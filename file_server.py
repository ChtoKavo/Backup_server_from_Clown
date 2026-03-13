import http.server
import socketserver
import os

# Устанавливаем корневой каталог на текущий рабочий каталог
os.chdir('/root/Envo')

PORT = 8080

Handler = http.server.SimpleHTTPRequestHandler

try:
    with socketserver.TCPServer(("0.0.0.0", PORT), Handler) as httpd:
        print(f"Сервер запущен на порту {PORT}. Доступен по адресу http://0.0.0.0:{PORT}")
        httpd.serve_forever()
except Exception as e:
    print(f"Ошибка запуска сервера: {e}")