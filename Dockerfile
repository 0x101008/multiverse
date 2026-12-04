# 平行宇宙 · 相遇模拟器 —— 单文件标准库服务，镜像很小
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8787 \
    HOST=0.0.0.0

WORKDIR /app
COPY . .

# 不用 root 跑；/app 需要可读即可
RUN useradd --create-home --uid 10001 universe \
    && chown -R universe:universe /app
USER universe

EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8787/api/health', timeout=3).status==200 else 1)"

CMD ["python", "server.py"]
