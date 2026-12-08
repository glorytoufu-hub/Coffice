USE wfc_spot;

-- Add account and customer interaction tables without removing or rewriting
-- any existing cafe, category, facility, promotion, or relationship rows.
-- Run this migration once, after reviewing it. Existing cafes remain public
-- listings and have a NULL owner until assigned by an administrator.

CREATE TABLE users (
  user_id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'cafe_owner', 'customer') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_username (username),
  KEY idx_users_role_active (role, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE cafes
  ADD COLUMN owner_user_id INT NULL,
  ADD UNIQUE KEY uq_cafes_owner_user_id (owner_user_id),
  ADD CONSTRAINT fk_cafes_owner_user
    FOREIGN KEY (owner_user_id) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE favorites (
  user_id INT NOT NULL,
  cafe_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, cafe_id),
  KEY idx_favorites_cafe_id (cafe_id),
  CONSTRAINT fk_favorites_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_favorites_cafe
    FOREIGN KEY (cafe_id) REFERENCES cafes (cafe_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE reviews (
  review_id INT NOT NULL AUTO_INCREMENT,
  customer_user_id INT NOT NULL,
  cafe_id INT NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  review_text VARCHAR(1000) NOT NULL,
  owner_reply TEXT NULL,
  owner_reply_by_user_id INT NULL,
  owner_reply_updated_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  UNIQUE KEY uq_reviews_customer_cafe (customer_user_id, cafe_id),
  KEY idx_reviews_cafe_created (cafe_id, created_at),
  KEY idx_reviews_owner_reply_user (owner_reply_by_user_id),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_customer
    FOREIGN KEY (customer_user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_cafe
    FOREIGN KEY (cafe_id) REFERENCES cafes (cafe_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_owner_reply_user
    FOREIGN KEY (owner_reply_by_user_id) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
