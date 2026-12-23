<?php

namespace App\Support;

use RuntimeException;

/** ดึงข้อมูลจากระบบอื่นไม่สำเร็จ · message เป็นภาษาไทยที่แสดงในหน้า "เชื่อมต่อระบบ" ได้เลย */
class SourceError extends RuntimeException {}
