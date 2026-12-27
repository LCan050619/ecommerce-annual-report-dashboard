@echo off
chcp 936 >nul
setlocal
title 电商运营年报数据分析看板 - 一键运行
cd /d "%~dp0代码文件"
set "PY="
where python >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto run
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
:run
if not defined PY (
    echo [错误] 未找到可用的 Python，请安装 Python 3.8 及以上版本并勾选 Add python.exe to PATH。
    pause
    exit /b 1
)
echo [1/2] 生成数据库并执行 16 项勾稽校验...
%PY% etl.py --quiet
if errorlevel 1 (
    echo [错误] 数据装载或勾稽校验失败，请查看上方输出。
    pause
    exit /b 1
)
echo [2/2] 启动看板服务（默认 http://127.0.0.1:8765/），浏览器将自动打开...
%PY% app.py
if errorlevel 1 pause
