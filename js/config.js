// ค่าที่เจ้าของเว็บตั้งเองก่อนนำแอพขึ้นเว็บ
'use strict';
// รหัสไคลเอนต์ OAuth จาก Google Cloud สำหรับให้ผู้ใช้เลือกซิงก์ผ่าน Google Drive ของตัวเอง (วิธีสร้างอยู่ใน README.md)
// รหัสนี้ไม่ใช่ความลับ เว้นว่างไว้ได้ แอพใช้ได้ครบทุกอย่างยกเว้นการซิงก์
const GOOGLE_CLIENT_ID = '1054002080326-si2nv28rar0h3fnk4g0dgmun3vle3m9m.apps.googleusercontent.com';
// ให้ผู้ใช้ใหม่เห็นปุ่ม "ลองด้วยข้อมูลตัวอย่าง" หรือไม่ (true / false) ผู้ใช้แต่ละคนปิดเปิดเองได้อีกทีในหน้าตั้งค่า
const SHOW_SAMPLE_BUTTON = true;
