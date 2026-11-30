CREATE DATABASE IF NOT EXISTS wfc_spot
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE wfc_spot;

CREATE TABLE categories (
  category_id INT NOT NULL AUTO_INCREMENT,
  category_name VARCHAR(100) NOT NULL,
  PRIMARY KEY (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE facilities (
  facility_id INT NOT NULL AUTO_INCREMENT,
  facility_name VARCHAR(100) NOT NULL,
  PRIMARY KEY (facility_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE cafes (
  cafe_id INT NOT NULL AUTO_INCREMENT,
  category_id INT NOT NULL,
  cafe_name VARCHAR(150) NOT NULL,
  address TEXT NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  price_range VARCHAR(50) DEFAULT NULL,
  opening_hours VARCHAR(100) DEFAULT NULL,
  description TEXT,
  PRIMARY KEY (cafe_id),
  KEY category_id (category_id),
  CONSTRAINT cafes_ibfk_1 FOREIGN KEY (category_id)
    REFERENCES categories (category_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE cafe_facilities (
  cafe_facility_id INT NOT NULL AUTO_INCREMENT,
  cafe_id INT NOT NULL,
  facility_id INT NOT NULL,
  PRIMARY KEY (cafe_facility_id),
  UNIQUE KEY cafe_id (cafe_id, facility_id),
  KEY facility_id (facility_id),
  CONSTRAINT cafe_facilities_ibfk_1 FOREIGN KEY (cafe_id)
    REFERENCES cafes (cafe_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT cafe_facilities_ibfk_2 FOREIGN KEY (facility_id)
    REFERENCES facilities (facility_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE promotions (
  promotion_id INT NOT NULL AUTO_INCREMENT,
  cafe_id INT NOT NULL,
  promotion_name VARCHAR(150) NOT NULL,
  promotion_type VARCHAR(50) DEFAULT NULL,
  start_date DATE DEFAULT NULL,
  end_date DATE DEFAULT NULL,
  is_featured TINYINT(1) DEFAULT 0,
  PRIMARY KEY (promotion_id),
  KEY cafe_id (cafe_id),
  CONSTRAINT promotions_ibfk_1 FOREIGN KEY (cafe_id)
    REFERENCES cafes (cafe_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO categories (category_id, category_name) VALUES
  (1, 'Coffee Shop'),
  (2, 'Bakery'),
  (3, 'Coworking Cafe'),
  (4, 'Restaurant Cafe');

INSERT INTO facilities (facility_id, facility_name) VALUES
  (1, 'Wi-Fi'),
  (2, 'Stopkontak'),
  (3, 'AC'),
  (4, 'Indoor Area'),
  (5, 'Outdoor Area'),
  (6, 'Smoking Area'),
  (7, 'Non-Smoking Area'),
  (8, 'Toilet'),
  (9, 'Parking'),
  (10, 'Meeting Room'),
  (11, 'VIP Room');

INSERT INTO cafes
  (cafe_id, category_id, cafe_name, address, latitude, longitude, price_range, opening_hours, description)
VALUES
  (1, 1, 'TOMORO COFFEE City Hall', 'City Hall, Komp. Perkantoran Gubernur, Jl. Pulau Bangka Blok B17, Air Itam, Pangkalpinang', -2.1502881, 106.1569847, 'Rp25.000–50.000', NULL, 'Cafe indoor ber-AC dengan sofa di lantai atas, meeting room, smoking area outdoor, parkir gratis, dan toilet'),
  (2, 1, 'D.lab Coffee and Eatery', 'Jl. A. Yani, Batin Tikal, Taman Sari, Pangkalpinang', -2.1236278, 106.1081002, 'Rp25.000–75.000', NULL, 'Cafe dengan area indoor yang nyaman untuk mengerjakan tugas, tetapi memiliki ruang yang terbatas'),
  (3, 1, 'Serene Coffee and Eatery', 'Jl. Jenderal Sudirman, Batin Tikal, Taman Sari, Pangkalpinang', -2.1166895, 106.1121541, 'Rp25.000–75.000', NULL, 'Cafe dengan ruangan indoor ber-AC, VIP room, dan area parkir luas'),
  (4, 1, 'Markoka Cafe', 'Jl. Balai No.20, Rw. Bangun, Taman Sari, Pangkalpinang', -2.1249229, 106.1091345, 'Rp25.000–100.000', NULL, 'Cafe dengan ruangan indoor ber-AC dan pemisahan area smoking serta non-smoking'),
  (5, 1, 'KINIKAWA COFFEE VOL3', 'Jl. A. Yani No.46, Batin Tikal, Taman Sari, Pangkalpinang', -2.1216774, 106.1078517, 'Rp25.000–75.000', NULL, 'Coffee shop lokal di Pangkalpinang');

INSERT INTO cafe_facilities (cafe_facility_id, cafe_id, facility_id) VALUES
  (3, 1, 3), (7, 1, 4), (8, 1, 5), (10, 1, 6), (12, 1, 8), (14, 1, 9), (15, 1, 10),
  (6, 2, 4),
  (2, 3, 3), (5, 3, 4), (13, 3, 9), (16, 3, 11),
  (1, 4, 3), (4, 4, 4), (9, 4, 6), (11, 4, 7);

INSERT INTO promotions
  (promotion_id, cafe_id, promotion_name, promotion_type, start_date, end_date, is_featured)
VALUES
  (1, 1, 'WFC Spot Featured Listing', 'Featured Listing', '2026-11-01', '2026-11-30', 1),
  (2, 3, 'WFC Spot Featured Listing', 'Featured Listing', '2026-11-01', '2026-11-30', 1),
  (4, 2, 'WFC Spot Cafe Promotion', 'Promotional Listing', '2026-11-01', '2026-11-15', 0);
