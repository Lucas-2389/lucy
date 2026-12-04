-- Mama Lucy · datos de prueba
-- Personal (usuario / PIN de prueba):
--   admin / 1234 (Administrador)   rosa / 1111 (Mozo)   juan / 1111 (Mozo)   lucy / 2222 (Cocinera)
-- Clientes de prueba (inician sesión con correo + código):
--   carla@ejemplo.com  → 5 visitas validadas: su próxima visita tiene 20 % de descuento
--   pedro@ejemplo.com  → 3 visitas validadas

INSERT INTO usuarios (id, nombre, usuario, pin_hash, rol) VALUES
  (1, 'Administración', 'admin', 'f8e68e8d44bfb5314974a97f787d017ff6ac9d0046083f28665fcf96f0cef80c', 'admin'),
  (2, 'Rosa Quispe',    'rosa',  'b0ef580d9becf2975e0c5cca556465b5ce71846c3cd2bb3bff79eebc2ffd3c72', 'mozo'),
  (3, 'Juan Huamán',    'juan',  '7551fd478b4479f6aa22f32e9be4e9c1687833888280957f5c9a76b01ff8fe80', 'mozo'),
  (4, 'Lucía Ccorahua', 'lucy',  'f06504395331ef356a83a93a6eeb8c6ec886c5f3d9506eef6cd623753cf591ac', 'cocinero');

-- Clientes de prueba: celular + PIN 1234 (hash antiguo SHA-256(celular:pin), se migra a PBKDF2 al entrar)
INSERT INTO usuarios (id, nombre, celular, pin_hash, rol, qr_token) VALUES
  (10, 'Carla Mendoza', '987654321', '9b299224cab3498a931e53a69ad1cd717e44e5afe30477fe1b792fe6b84107cf', 'cliente', 'ML-CARLA-7F3K9Q'),
  (11, 'Pedro Rojas',   '912345678', 'f72763342b927417947c6e5187628b6c3041bdbced80a38d5c0aee24d7d4fea2', 'cliente', 'ML-PEDRO-2M8XRT');

INSERT INTO categorias (id, nombre, orden) VALUES
  (1, 'Menú del día', 1),
  (2, 'Segundos', 2),
  (3, 'Caldos y sopas', 3),
  (4, 'Bebidas', 4);

INSERT INTO platos (id, categoria_id, nombre, descripcion, precio, disponible, destacado, foto_key, orden) VALUES
  (1, 1, 'Menú del día', 'Entrada + segundo + refresco. Pregunta al mozo por las opciones de hoy.', 1500, 1, 1, 'platos/menu-del-dia.jpg', 1),
  (2, 2, 'Puca picante', 'Guiso ayacuchano de papa, maní tostado y chicharrón en aderezo de ají panca.', 1800, 1, 0, 'platos/puca-picante.jpg', 1),
  (3, 2, 'Tallarín saltado', 'Fideos salteados al wok con trozos de carne, cebolla, tomate y sillao.', 2000, 1, 0, 'platos/tallarin-saltado.jpg', 2),
  (4, 2, 'Lomo saltado', 'Lomo fino al wok con cebolla, tomate, papas fritas crujientes y arroz blanco.', 2800, 1, 0, 'platos/lomo-saltado.jpg', 3),
  (5, 3, 'Mondongo', 'Sopa tradicional ayacuchana cocida a fuego lento con maíz pelado y hierbabuena.', 1800, 1, 0, 'platos/mondongo.jpg', 1),
  (6, 3, 'Caldo de gallina', 'Sustancioso caldo con presa de gallina, fideos, papa amarilla, huevo y cebollita china.', 1600, 1, 0, 'platos/caldo-de-gallina.jpg', 2),
  (7, 3, 'Caldo de cordero', 'Caldo reconfortante de cordero tierno con papa, arroz y toque de hierbabuena.', 1800, 1, 0, 'platos/caldo-de-cordero.jpg', 3),
  (8, 4, 'Chicha morada', 'Refresco de maíz morado con piña, canela y clavo. Vaso.', 600, 1, 0, 'platos/chicha-morada.jpg', 1),
  (9, 4, 'Emoliente', 'Bebida caliente de hierbas andinas, linaza y limón.', 400, 1, 0, 'platos/emoliente.jpg', 2);

INSERT INTO mesas (numero) VALUES (1),(2),(3),(4),(5),(6),(7),(8);

-- Historial de ejemplo: atenciones ya cobradas para generar visitas pasadas
INSERT INTO atenciones (id, mesa_id, mozo_id, estado, abierta_en, cerrada_en) VALUES
  (1, 2, 2, 'cobrada', '2026-11-03 13:05:00', '2026-11-03 14:00:00'),
  (2, 4, 2, 'cobrada', '2026-11-10 13:10:00', '2026-11-10 14:05:00'),
  (3, 1, 3, 'cobrada', '2026-11-17 12:50:00', '2026-11-17 13:40:00'),
  (4, 3, 2, 'cobrada', '2026-11-24 13:20:00', '2026-11-24 14:10:00'),
  (5, 5, 3, 'cobrada', '2026-11-30 13:00:00', '2026-11-30 13:55:00');

INSERT INTO comensales (id, atencion_id, numero, nombre, cliente_id) VALUES
  (1, 1, 1, 'Carla', 10), (2, 1, 2, 'Pedro', 11),
  (3, 2, 1, 'Carla', 10),
  (4, 3, 1, 'Carla', 10), (5, 3, 2, 'Pedro', 11),
  (6, 4, 1, 'Carla', 10), (7, 4, 2, 'Pedro', 11),
  (8, 5, 1, 'Carla', 10);

INSERT INTO items (atencion_id, comensal_id, plato_id, cantidad, precio, observacion, comanda_id) VALUES
  (1, 1, 4, 1, 2800, '', NULL), (1, 2, 2, 1, 1800, '', NULL),
  (2, 3, 6, 1, 1600, '', NULL),
  (3, 4, 1, 1, 1500, '', NULL), (3, 5, 3, 1, 2000, '', NULL),
  (4, 6, 2, 1, 1800, '', NULL), (4, 7, 4, 1, 2800, '', NULL),
  (5, 8, 7, 1, 1800, '', NULL);

INSERT INTO visitas (cliente_id, atencion_id, comensal_id, fecha, estado, consumo, escaneada_por, escaneada_en, validada_por, validada_en) VALUES
  (10, 1, 1, '2026-11-03', 'validada', 2800, 2, '2026-11-03 13:55:00', 2, '2026-11-03 13:56:00'),
  (11, 1, 2, '2026-11-03', 'validada', 1800, 2, '2026-11-03 13:57:00', 2, '2026-11-03 13:57:30'),
  (10, 2, 3, '2026-11-10', 'validada', 1600, 2, '2026-11-10 14:00:00', 2, '2026-11-10 14:00:20'),
  (10, 3, 4, '2026-11-17', 'validada', 1500, 3, '2026-11-17 13:35:00', 3, '2026-11-17 13:35:30'),
  (11, 3, 5, '2026-11-17', 'validada', 2000, 3, '2026-11-17 13:36:00', 3, '2026-11-17 13:36:20'),
  (10, 4, 6, '2026-11-24', 'validada', 1800, 2, '2026-11-24 14:05:00', 1, '2026-11-24 14:06:00'),
  (11, 4, 7, '2026-11-24', 'validada', 2800, 2, '2026-11-24 14:07:00', 2, '2026-11-24 14:07:30'),
  (10, 5, 8, '2026-11-30', 'validada', 1800, 3, '2026-11-30 13:50:00', 3, '2026-11-30 13:50:40');
