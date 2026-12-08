USE wfc_spot;

-- Additive workspace booking schema. Review and apply manually only after approval.
ALTER TABLE cafes
  ADD COLUMN workspace_hourly_rate DECIMAL(12,2) UNSIGNED NULL,
  ADD COLUMN workspace_capacity SMALLINT UNSIGNED NULL,
  ADD CONSTRAINT chk_cafes_workspace_hourly_rate
    CHECK (workspace_hourly_rate IS NULL OR workspace_hourly_rate > 0),
  ADD CONSTRAINT chk_cafes_workspace_capacity
    CHECK (workspace_capacity IS NULL OR workspace_capacity > 0);

CREATE TABLE workspace_menus (
  menu_id INT NOT NULL AUTO_INCREMENT,
  cafe_id INT NOT NULL,
  menu_name VARCHAR(150) NOT NULL,
  menu_type ENUM('food', 'drink') NOT NULL,
  price DECIMAL(12,2) UNSIGNED NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (menu_id),
  KEY idx_workspace_menus_cafe_availability (cafe_id, is_available, menu_type),
  CONSTRAINT chk_workspace_menus_price CHECK (price > 0),
  CONSTRAINT fk_workspace_menus_cafe
    FOREIGN KEY (cafe_id) REFERENCES cafes (cafe_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE workspace_bookings (
  booking_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_user_id INT NOT NULL,
  cafe_id INT NOT NULL,
  hourly_rate_snapshot DECIMAL(12,2) UNSIGNED NOT NULL,
  booking_start_at DATETIME NOT NULL,
  booking_end_at DATETIME NOT NULL,
  duration_hours TINYINT UNSIGNED NOT NULL,
  guest_count SMALLINT UNSIGNED NOT NULL,
  workspace_subtotal DECIMAL(18,2) UNSIGNED NOT NULL,
  menu_subtotal DECIMAL(18,2) UNSIGNED NOT NULL,
  total_amount DECIMAL(18,2) UNSIGNED NOT NULL,
  payment_method ENUM('on_site') NOT NULL DEFAULT 'on_site',
  status ENUM('Pending', 'Confirmed', 'Rejected', 'Completed') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_id),
  KEY idx_workspace_bookings_customer (customer_user_id, created_at),
  KEY idx_workspace_bookings_cafe_time (cafe_id, status, booking_start_at, booking_end_at),
  KEY idx_workspace_bookings_status_created (status, created_at),
  CONSTRAINT chk_workspace_bookings_duration CHECK (duration_hours BETWEEN 1 AND 12),
  CONSTRAINT chk_workspace_bookings_guest_count CHECK (guest_count > 0),
  CONSTRAINT chk_workspace_bookings_end CHECK (booking_end_at > booking_start_at),
  CONSTRAINT chk_workspace_bookings_total
    CHECK (total_amount = workspace_subtotal + menu_subtotal),
  CONSTRAINT fk_workspace_bookings_customer
    FOREIGN KEY (customer_user_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_workspace_bookings_cafe
    FOREIGN KEY (cafe_id) REFERENCES cafes (cafe_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE workspace_booking_items (
  booking_item_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id INT UNSIGNED NOT NULL,
  menu_id INT NULL,
  menu_name_snapshot VARCHAR(150) NOT NULL,
  menu_type_snapshot ENUM('food', 'drink') NOT NULL,
  unit_price_snapshot DECIMAL(12,2) UNSIGNED NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  line_total DECIMAL(18,2) UNSIGNED NOT NULL,
  PRIMARY KEY (booking_item_id),
  UNIQUE KEY uq_workspace_booking_menu (booking_id, menu_id),
  KEY idx_workspace_booking_items_menu (menu_id),
  CONSTRAINT chk_workspace_booking_items_quantity CHECK (quantity > 0),
  CONSTRAINT chk_workspace_booking_items_price CHECK (unit_price_snapshot > 0),
  CONSTRAINT chk_workspace_booking_items_total
    CHECK (line_total = unit_price_snapshot * quantity),
  CONSTRAINT fk_workspace_booking_items_booking
    FOREIGN KEY (booking_id) REFERENCES workspace_bookings (booking_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_workspace_booking_items_menu
    FOREIGN KEY (menu_id) REFERENCES workspace_menus (menu_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
