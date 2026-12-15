#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os
import re
import hmac
import hashlib
import time
import base64
import json

def load_env():
    # Try parent directory (.env is in parent of scripts/)
    scripts_dir = os.path.dirname(os.path.abspath(__file__))
    project_dir = os.path.dirname(scripts_dir)
    env_path = os.path.join(project_dir, '.env')
    
    if not os.path.exists(env_path):
        # fallback to current working directory
        env_path = '.env'
        
    if os.path.exists(env_path):
        with open(env_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#'):
                    m = re.match(r'^\s*([\w.-]+)\s*=\s*(.*)\s*$', line)
                    if m:
                        key, val = m.group(1), m.group(2)
                        # Strip single/double quotes
                        if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                            val = val[1:-1]
                        os.environ[key] = val

def ask_yes_no(prompt, default="y"):
    ans = input(f"{prompt} (y/n, 默认 {default}): ").strip().lower()
    if not ans:
        return default == "y"
    return ans == "y"

def main():
    print("=== Admin Setup URL Generator (Invitation Mode) ===")
    load_env()
    
    # 1. Get Secret
    secret = os.environ.get("ADMIN_SESSION_SECRET") or os.environ.get("ADMIN_PASSWORD")
    if not secret:
        print("\n[WARNING] ADMIN_SESSION_SECRET or ADMIN_PASSWORD not found in environment (.env).")
        user_secret = input("Please enter the secret key (press Enter to use the default 'admin-session-secret'): ").strip()
        secret = user_secret if user_secret else "admin-session-secret"
        if secret == "admin-session-secret":
            print("[WARNING] Using default insecure key. Please configure ADMIN_SESSION_SECRET in production!")
    else:
        print(f"\nLoaded secret key from .env (length: {len(secret)})")
        
    # 2. Get Base URL
    base_url = input("\nEnter the base URL of your application [http://localhost:3000]: ").strip()
    if not base_url:
        base_url = "http://localhost:3000"
    if base_url.endswith("/"):
        base_url = base_url[:-1]
        
    # 3. User Metadata Prompts
    print("\n--- 账号基本信息 ---")
    username = input("用户名 [admin]: ").strip()
    if not username:
        username = "admin"
        
    display_name = input("显示名称 [管理员]: ").strip()
    if not display_name:
        display_name = "管理员"
        
    # 4. User Permissions Prompts
    print("\n--- 模块权限设置 ---")
    full_perms = ask_yes_no("是否授予所有模块的所有读/写权限？", default="y")
    
    permissions = {}
    if full_perms:
        permissions = {
            "canReadPlayers": True,
            "canWritePlayers": True,
            "canWritePlayerMargin": True,
            "canWritePlayerRating": True,
            "canWritePlayerStatus": True,
            "canReadOrders": True,
            "canWriteOrders": True,
            "canReadBills": True,
            "canWriteBills": True,
            "canReadSettlements": True,
            "canWriteSettlements": True,
            "canReadTypes": True,
            "canWriteTypes": True
        }
    else:
        # Group 1: Players
        print("\n[选手管理]")
        read_players = ask_yes_no("  允许读取选手？", default="y")
        write_players = ask_yes_no("  允许编辑选手/修改押金/修改评分与状态？", default="y")
        permissions.update({
            "canReadPlayers": read_players,
            "canWritePlayers": write_players,
            "canWritePlayerMargin": write_players,
            "canWritePlayerRating": write_players,
            "canWritePlayerStatus": write_players
        })
        
        # Group 2: Orders
        print("\n[订单管理]")
        read_orders = ask_yes_no("  允许读取订单？", default="y")
        write_orders = ask_yes_no("  允许编辑订单？", default="y")
        permissions.update({
            "canReadOrders": read_orders,
            "canWriteOrders": write_orders
        })
        
        # Group 3: Bills & Settlements
        print("\n[账单与结算]")
        read_bills = ask_yes_no("  允许读取账单与结算？", default="y")
        write_bills = ask_yes_no("  允许结算账单与管理结算？", default="y")
        permissions.update({
            "canReadBills": read_bills,
            "canWriteBills": write_bills,
            "canReadSettlements": read_bills,
            "canWriteSettlements": write_bills
        })
        
        # Group 4: Config/Types
        print("\n[参数配置]")
        read_types = ask_yes_no("  允许读取配置类型？", default="y")
        write_types = ask_yes_no("  允许管理配置类型？", default="y")
        permissions.update({
            "canReadTypes": read_types,
            "canWriteTypes": write_types
        })

    # 5. Expiration
    print("\n--- 安全设置 ---")
    expire_hours_str = input("链接有效期 (单位: 小时, 默认 24): ").strip()
    try:
        expire_hours = float(expire_hours_str) if expire_hours_str else 24.0
    except ValueError:
        expire_hours = 24.0
        
    from datetime import datetime, timezone, timedelta
    tz_sh = timezone(timedelta(hours=8))
    now_sh = datetime.now(timezone.utc).astimezone(tz_sh)
    expire_time = now_sh + timedelta(hours=expire_hours)
    expires_str = expire_time.strftime("%Y-%m-%d %H:%M:%S")
    
    # 6. Generate Token
    payload = {
        "username": username,
        "displayName": display_name,
        "permissions": permissions,
        "expires": expires_str
    }
    
    payload_json = json.dumps(payload, separators=(',', ':'), ensure_ascii=False)
    payload_b64 = base64.urlsafe_b64encode(payload_json.encode("utf-8")).decode("utf-8").rstrip("=")
    
    # HMAC-SHA256 signature of the base64 payload
    sig_hex = hmac.new(
        secret.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()
    
    token = f"{payload_b64}.{sig_hex}"
    setup_url = f"{base_url}/admin/setup?token={token}"
    
    print("\n----------------------------------------")
    print(f"安全邀请 URL 生成成功！ (有效期: {expire_hours} 小时)")
    print("----------------------------------------")
    print(setup_url)
    print("----------------------------------------")
    print("使用指南:")
    print("1. 将上述 URL 发送给该管理员/操作员。")
    print("2. 用户打开链接后，将以只读形式确认账号信息与设定权限。")
    print("3. 用户在输入框中设置自己的登录密码/通行码后即可完成账号创建并登录。")
    print("----------------------------------------\n")

if __name__ == "__main__":
    main()
