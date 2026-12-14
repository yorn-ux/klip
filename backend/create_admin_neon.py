# create_admin_neon.py
import os

# Set these in your shell before running. Never write them into this file.
DATABASE_URL = os.environ["DATABASE_URL"]

import psycopg2
from app.core.security import hash_password

def create_admin():
    conn = psycopg2.connect(DATABASE_URL)
    cur = conn.cursor()
    
    admin_email = os.getenv("ADMIN_EMAIL", "root@klip.com").lower().strip()
    admin_password = os.environ["ADMIN_PASSWORD"]
    hashed_pw = hash_password(admin_password)
    
    # Delete existing
    cur.execute("DELETE FROM users WHERE email = %s", (admin_email,))
    
    # Insert admin
    cur.execute("""
        INSERT INTO users (
            operator_id, email, full_name, hashed_password, 
            role, is_verified, is_active, kyc_status, 
            enrolled_by, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
    """, (
        "ADMIN-001", admin_email, "System Administrator", hashed_pw,
        "ADMIN", True, True, "VERIFIED", "system"
    ))
    
    conn.commit()
    
    # Verify
    cur.execute("SELECT email, role, is_verified FROM users WHERE email = %s", (admin_email,))
    result = cur.fetchone()
    print(f"✅ Admin created: {result}")
    
    cur.close()
    conn.close()

if __name__ == "__main__":
    create_admin()