"""iTransformer (ICLR 2024) — 变量间 Attention + 时间维 FFN"""

import torch
import torch.nn as nn
import torch.nn.functional as F


class DataEmbedding(nn.Module):
    """将每个变量的时序投影到嵌入空间 + 位置编码"""

    def __init__(self, seq_len, d_model, dropout=0.1):
        super().__init__()
        self.value_embedding = nn.Linear(seq_len, d_model)
        self.position_embedding = nn.Parameter(torch.randn(1, 1, d_model) * 0.02)
        self.dropout = nn.Dropout(dropout)
        self.d_model = d_model

    def forward(self, x):
        # x: (B, V, L)  V=变量数, L=序列长度
        x = self.value_embedding(x)  # (B, V, d_model)
        x = x + self.position_embedding
        return self.dropout(x)


class EncoderLayer(nn.Module):
    """iTransformer Encoder 层: 变量间 Self-Attn + FFN"""

    def __init__(self, d_model, n_heads, d_ff, dropout=0.1):
        super().__init__()
        self.attn = nn.MultiheadAttention(d_model, n_heads, dropout=dropout, batch_first=True)
        self.norm1 = nn.LayerNorm(d_model)
        self.norm2 = nn.LayerNorm(d_model)
        self.ffn = nn.Sequential(
            nn.Linear(d_model, d_ff),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(d_ff, d_model),
            nn.Dropout(dropout),
        )
        self.dropout_attn = nn.Dropout(dropout)

    def forward(self, x):
        # Self-Attention
        attn_out, _ = self.attn(x, x, x)
        x = x + self.dropout_attn(attn_out)
        x = self.norm1(x)
        # FFN
        ffn_out = self.ffn(x)
        x = x + ffn_out
        x = self.norm2(x)
        return x


class iTransformer(nn.Module):
    """iTransformer: 变量维度做 Attention，时间维度做 FFN"""

    def __init__(self, n_vars, seq_len, d_model=128, n_heads=4, n_layers=3,
                 d_ff=512, dropout=0.1, num_classes=3):
        super().__init__()

        self.embedding = DataEmbedding(seq_len, d_model, dropout)
        self.encoders = nn.ModuleList([
            EncoderLayer(d_model, n_heads, d_ff, dropout)
            for _ in range(n_layers)
        ])

        # 聚合所有变量 token → 分类
        self.projection = nn.Sequential(
            nn.LayerNorm(d_model),
            nn.Linear(d_model, d_model),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(d_model, num_classes),
        )

    def forward(self, x):
        """
        x: (B, V, L)  B=batch, V=变量数, L=序列长度
        返回: (B, num_classes)
        """
        # 嵌入
        x = self.embedding(x)  # (B, V, d_model)

        # Encoder（变量间 Attention）
        for encoder in self.encoders:
            x = encoder(x)  # (B, V, d_model)

        # 聚合变量维度 → 分类
        x = x.mean(dim=1)  # (B, d_model)
        return self.projection(x)  # (B, num_classes)
