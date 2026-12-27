@echo off
chcp 936 >nul
setlocal
title 电商运营年报数据分析看板 - 运行测试
cd /d "%~dp0"
set "PY="
where python >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto run
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
:run
if not defined PY (
    echo [错误] 未找到可用的 Python，请安装 Python 3.8 及以上版本。
    pause
    exit /b 1
)
echo ===== 1. 数据装载与勾稽校验 =====
%PY% etl.py
echo.
echo ===== 2. 单元测试 =====
%PY% run_tests.py
echo.
pause
