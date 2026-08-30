"""iTransformer 训练脚本 - v3 最终版"""

import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import torch
import torch.nn as nn
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from sklearn.metrics import f1_score, classification_report

import config
from itransformer import iTransformer
from dataset import load_and_prepare


def train_epoch(model, loader, criterion, optimizer, device):
    model.train()
    total_loss, correct, total = 0, 0, 0
    for X, y in loader:
        X, y = X.to(device, non_blocking=True), y.to(device, non_blocking=True)
        optimizer.zero_grad(set_to_none=True)
        logits = model(X)
        loss = criterion(logits, y)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), config.GRAD_CLIP)
        optimizer.step()
        total_loss += loss.item() * X.size(0)
        preds = logits.argmax(dim=1)
        correct += (preds == y).sum().item()
        total += y.size(0)
    return total_loss / total, correct / total


@torch.no_grad()
def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss, correct, total = 0, 0, 0
    all_preds, all_labels = [], []
    for X, y in loader:
        X, y = X.to(device, non_blocking=True), y.to(device, non_blocking=True)
        logits = model(X)
        loss = criterion(logits, y)
        total_loss += loss.item() * X.size(0)
        preds = logits.argmax(dim=1)
        correct += (preds == y).sum().item()
        total += y.size(0)
        all_preds.extend(preds.cpu().numpy())
        all_labels.extend(y.cpu().numpy())
    f1 = f1_score(all_labels, all_preds, average="macro")
    return total_loss / total, correct / total, f1


def main():
    print("=" * 60)
    print("iTransformer v3 - Global Scaler + Stronger Regularization")
    print("=" * 60)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("Device:", device)
    if device.type == "cuda":
        print("GPU:", torch.cuda.get_device_name(0))

    print("\n-- Loading Data --")
    train_loader, val_loader, test_loader, class_weights, scaler, (n_vars, seq_len) = load_and_prepare()

    print("\n-- Building iTransformer --")
    model = iTransformer(
        n_vars=n_vars, seq_len=seq_len,
        d_model=config.D_MODEL, n_heads=config.N_HEADS, n_layers=config.N_LAYERS,
        d_ff=config.D_FF, dropout=config.DROPOUT, num_classes=config.NUM_CLASSES,
    ).to(device)
    print("  Parameters:", f"{sum(p.numel() for p in model.parameters()):,}")

    class_weights = class_weights.to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights)
    optimizer = AdamW(model.parameters(), lr=config.LEARNING_RATE, weight_decay=config.WEIGHT_DECAY)
    scheduler = CosineAnnealingLR(optimizer, T_max=config.EPOCHS)

    print("\n-- Training --")
    best_val_acc, best_epoch, patience_counter = 0, 0, 0

    for epoch in range(1, config.EPOCHS + 1):
        t0 = time.time()
        train_loss, train_acc = train_epoch(model, train_loader, criterion, optimizer, device)
        val_loss, val_acc, val_f1 = evaluate(model, val_loader, criterion, device)
        scheduler.step()
        elapsed = time.time() - t0

        status = ""
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_epoch = epoch
            patience_counter = 0
            status = " [BEST]"
            os.makedirs(config.MODEL_DIR, exist_ok=True)
            torch.save({
                "epoch": epoch, "val_acc": val_acc, "val_f1": val_f1,
                "model_state_dict": model.state_dict(),
                "scaler_mean": scaler.mean_.tolist(),
                "scaler_scale": scaler.scale_.tolist(),
                "feature_cols": config.FEATURE_COLS,
                "n_vars": n_vars, "seq_len": seq_len,
            }, os.path.join(config.MODEL_DIR, config.MODEL_NAME + ".pt"))
        else:
            patience_counter += 1
            if patience_counter >= config.PATIENCE:
                print("  Early stopping at epoch", epoch)
                break

        gap = train_acc - val_acc
        print("E %3d | tr loss=%.4f acc=%.4f | vl loss=%.4f acc=%.4f f1=%.4f gap=%.3f | %.1fs%s" %
              (epoch, train_loss, train_acc, val_loss, val_acc, val_f1, gap, elapsed, status))

    print("\nBest: epoch=%d val_acc=%.4f" % (best_epoch, best_val_acc))

    print("\n-- Testing --")
    ckpt = torch.load(os.path.join(config.MODEL_DIR, config.MODEL_NAME + ".pt"), map_location=device)
    model.load_state_dict(ckpt["model_state_dict"])
    test_loss, test_acc, test_f1 = evaluate(model, test_loader, criterion, device)
    print("Test  loss=%.4f  acc=%.4f  f1=%.4f" % (test_loss, test_acc, test_f1))

    print("\n-- Classification Report --")
    all_preds, all_labels = [], []
    model.eval()
    for X, y in test_loader:
        X = X.to(device)
        logits = model(X)
        all_preds.extend(logits.argmax(dim=1).cpu().numpy())
        all_labels.extend(y.numpy())
    print(classification_report(all_labels, all_preds, target_names=["Down(-1)", "Flat(0)", "Up(+1)"]))


if __name__ == "__main__":
    main()
