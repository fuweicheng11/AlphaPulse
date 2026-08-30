"""MySQL connection pool — 避免每次请求新建连接导致超时"""
import os
import pymysql
import threading
import time
from queue import Queue, Empty

MYSQL_CONFIG = {
    "host": os.environ.get("MYSQL_HOST", "192.168.56.101"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "agri"),
    "password": os.environ.get("MYSQL_PASSWORD", ""),
    "database": os.environ.get("MYSQL_DATABASE", "agri_ai"),
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "connect_timeout": 5,
    "read_timeout": 10,
}

POOL_SIZE = 8
_pool: Queue = None
_lock = threading.Lock()
_created_count = 0


def _new_conn():
    global _created_count
    _created_count += 1
    return pymysql.connect(**MYSQL_CONFIG)


def _get_pool():
    global _pool
    if _pool is None:
        with _lock:
            if _pool is None:
                _pool = Queue(maxsize=POOL_SIZE)
                for _ in range(POOL_SIZE):
                    _pool.put(_new_conn())
    return _pool


def get_conn():
    """从池中获取一个连接，用完必须调用 return_conn() 归还"""
    pool = _get_pool()
    try:
        conn = pool.get(timeout=5)
        # ping 检查连接是否存活
        try:
            conn.ping(reconnect=True)
        except Exception:
            conn = _new_conn()
        return conn
    except Empty:
        # 池耗尽，临时新建
        return _new_conn()


def return_conn(conn):
    """归还连接到池"""
    if conn is None:
        return
    pool = _get_pool()
    try:
        # 检查连接是否仍可用
        conn.ping(reconnect=False)
        if pool.full():
            conn.close()
        else:
            pool.put_nowait(conn)
    except Exception:
        try:
            conn.close()
        except Exception:
            pass


def query(sql, params=None):
    """从连接池执行查询，自动获取和归还连接"""
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute(sql, params)
        rows = cur.fetchall()
        cur.close()
        return rows
    finally:
        return_conn(conn)


def pool_stats():
    """返回连接池状态（调试用）"""
    pool = _get_pool()
    return {"size": POOL_SIZE, "available": pool.qsize(), "created": _created_count}
