
DROP TABLE IF EXISTS certificats_tracabilite;
DROP TABLE IF EXISTS mouvements_scans;
DROP TABLE IF EXISTS lots_bois;
DROP TABLE IF EXISTS sites;
DROP TABLE IF EXISTS demandes_inscription;
DROP TABLE IF EXISTS utilisateurs;

-- Activation des clés étrangères dans SQLite
PRAGMA foreign_keys = ON;

-- 1. TABLE DES ACTEURS / UTILISATEURS VALIDÉS (Section 4.1.e & 4.2)
CREATE TABLE IF NOT EXISTS utilisateurs (
    id_utilisateur INTEGER PRIMARY KEY AUTOINCREMENT,
    nom_complet TEXT NOT NULL,
    entreprise TEXT,
    telephone TEXT  NOT NULL,
    mot_de_passe_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('EXPLOITANT', 'TRANSPORTEUR', 'DEPOT', 'NEGOCIANT', 'CONTROLEUR', 'ADMIN')),
    actif INTEGER DEFAULT 1,
    date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 1bis. TABLE DES DEMANDES D'INSCRIPTION (Soumises à la validation de l'Administrateur)
CREATE TABLE IF NOT EXISTS demandes_inscription (
    id_inscription INTEGER PRIMARY KEY AUTOINCREMENT,
    nom_complet TEXT NOT NULL,
    entreprise TEXT,
    telephone TEXT  NOT NULL,
    mot_de_passe_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('EXPLOITANT', 'TRANSPORTEUR', 'DEPOT', 'NEGOCIANT', 'CONTROLEUR', 'ADMIN')),
    actif INTEGER DEFAULT 0,
    statut_demande TEXT NOT NULL DEFAULT 'EN_ATTENTE' CHECK(statut_demande IN ('EN_ATTENTE', 'APPROUVEE', 'REJETEE')),
    motif_rejet TEXT,
    id_admin_validateur INTEGER,
    date_traitement DATETIME,
    date_creation DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_admin_validateur) REFERENCES utilisateurs(id_utilisateur)
);

-- 2. TABLE DES SITES ET PARCELLES (Forêts, Parcs, Dépôts, Scieries, Ports) (Section 1.2 & 4.1.c)
CREATE TABLE IF NOT EXISTS sites (
    id_site INTEGER PRIMARY KEY AUTOINCREMENT,
    nom_site TEXT NOT NULL,
    type_site TEXT NOT NULL CHECK(type_site IN ('PARCELLE_FORET', 'PARC_CHARGEMENT', 'DEPOT_TRANSIT', 'USINE_SCIERIE', 'PORT_EXPORT')),
    region TEXT DEFAULT 'Centre',
    localite TEXT DEFAULT 'Mbalmayo',
    numero_permis TEXT,
    quota_autorise_m3 REAL,
    latitude REAL,
    longitude REAL
);

-- 3. TABLE DES LOTS DE BOIS (Section 4.1.a & 4.1.b)
CREATE TABLE IF NOT EXISTS lots_bois (
    id_lot INTEGER PRIMARY KEY AUTOINCREMENT,
    code_lot_unique TEXT UNIQUE NOT NULL,
    qr_code_hash TEXT UNIQUE NOT NULL,
    essence TEXT NOT NULL,
    volume_m3 REAL NOT NULL CHECK(volume_m3 > 0),
    nombre_pieces INTEGER NOT NULL CHECK(nombre_pieces > 0),
    dimensions TEXT,
    id_parcelle_origine INTEGER NOT NULL,
    id_exploitant INTEGER NOT NULL,
    date_coupe DATE NOT NULL,
    date_enregistrement DATETIME DEFAULT CURRENT_TIMESTAMP,
    statut_actuel TEXT NOT NULL DEFAULT 'EN_FORET' CHECK(statut_actuel IN ('EN_FORET', 'EN_TRANSIT', 'EN_STOCK', 'EN_TRANSFORMATION', 'LIVRE', 'VENDU', 'BLOQUE')),
    id_detenteur_actuel INTEGER NOT NULL,
    photo_lot_path TEXT,
    observations TEXT,
    statut_sync TEXT DEFAULT 'EN_ATTENTE' CHECK(statut_sync IN ('EN_ATTENTE', 'SYNCHRONISE', 'ERREUR')),
    derniere_maj DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_parcelle_origine) REFERENCES sites(id_site),
    FOREIGN KEY (id_exploitant) REFERENCES utilisateurs(id_utilisateur),
    FOREIGN KEY (id_detenteur_actuel) REFERENCES utilisateurs(id_utilisateur)
);

-- 4. TABLE HISTORIQUE DES MOUVEMENTS & SCANS GPS (Section 4.1.c, 4.1.d & 7.2)
CREATE TABLE IF NOT EXISTS mouvements_scans (
    id_mouvement INTEGER PRIMARY KEY AUTOINCREMENT,
    id_lot INTEGER NOT NULL,
    id_acteur_scan INTEGER NOT NULL,
    id_nouveau_detenteur INTEGER,
    action_type TEXT NOT NULL CHECK(action_type IN ('CREATION_LOT', 'CHARGEMENT', 'DEPART_TRANSPORT', 'ARRIVEE_DEPOT', 'TRANSFORMATION', 'CONTROLE_ROUTIER', 'LIVRAISON_FINALE')),
    id_site_depart INTEGER,
    id_site_arrivee INTEGER,
    latitude_scan REAL NOT NULL,
    longitude_scan REAL NOT NULL,
    precision_gps_m REAL,
    immatriculation_vehicule TEXT,
    distance_parcourue_km REAL DEFAULT 0.0,
    emission_co2_estimee_kg REAL DEFAULT 0.0,
    horodatage_scan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    alerte_incoherence INTEGER DEFAULT 0,
    commentaire_controle TEXT,
    statut_sync TEXT DEFAULT 'EN_ATTENTE' CHECK(statut_sync IN ('EN_ATTENTE', 'SYNCHRONISE')),
    FOREIGN KEY (id_lot) REFERENCES lots_bois(id_lot),
    FOREIGN KEY (id_acteur_scan) REFERENCES utilisateurs(id_utilisateur),
    FOREIGN KEY (id_nouveau_detenteur) REFERENCES utilisateurs(id_utilisateur),
    FOREIGN KEY (id_site_depart) REFERENCES sites(id_site),
    FOREIGN KEY (id_site_arrivee) REFERENCES sites(id_site)
);

-- 5. TABLE DES RAPPORTS ET CERTIFICATS D'EXPORT (EUDR / FLEGT) (Section 1.3 & 4.1.e)
CREATE TABLE IF NOT EXISTS certificats_tracabilite (
    id_certificat INTEGER PRIMARY KEY AUTOINCREMENT,
    numero_certificat TEXT UNIQUE NOT NULL,
    id_lot INTEGER NOT NULL,
    norme_conformite TEXT CHECK(norme_conformite IN ('EUDR', 'APV_FLEGT', 'FSC', 'PEFC', 'NATIONAL')),
    empreinte_carbone_totale_kg REAL NOT NULL,
    date_generation DATETIME DEFAULT CURRENT_TIMESTAMP,
    url_pdf_genere TEXT,
    FOREIGN KEY (id_lot) REFERENCES lots_bois(id_lot)
);

-- INDEX POUR ACCÉLÉRER LA RECHERCHE (< 30 SECONDES)
CREATE INDEX IF NOT EXISTS idx_lots_qr ON lots_bois(qr_code_hash);
CREATE INDEX IF NOT EXISTS idx_lots_statut ON lots_bois(statut_actuel);
CREATE INDEX IF NOT EXISTS idx_mouvements_lot ON mouvements_scans(id_lot);
CREATE INDEX IF NOT EXISTS idx_sync_lots ON lots_bois(statut_sync);
CREATE INDEX IF NOT EXISTS idx_sync_mouvements ON mouvements_scans(statut_sync);
CREATE INDEX IF NOT EXISTS idx_demandes_statut ON demandes_inscription(statut_demande);

PRAGMA foreign_keys = ON;
-- À ajouter dans la section DROP TABLE (en haut de ton script, avant utilisateurs)
DROP TABLE IF EXISTS messages;

-- 6. TABLE DES MESSAGES (Tchat global commun à tous les acteurs)
CREATE TABLE IF NOT EXISTS messages (
    id_msg INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utilisateur INTEGER NOT NULL,
    contenu TEXT NOT NULL,
    heure DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_utilisateur) REFERENCES utilisateurs(id_utilisateur) ON DELETE CASCADE
);

-- Index pour charger rapidement l'historique récent du tchat
CREATE INDEX IF NOT EXISTS idx_messages_heure ON messages(heure DESC);

-- Données de test cohérentes avec les utilisateurs existants
INSERT INTO messages (id_utilisateur, contenu, heure) VALUES
(1, 'Bonjour à tous, le chargement du lot GWID-2026-MBM-0001 est terminé sur la parcelle UFA 09-024.', '2026-12-16 08:15:00'),
(3, 'Bien reçu Jean-Baptiste, je suis en route vers le dépôt de transit de Mbalmayo avec le lot 0003.', '2026-12-16 08:22:00'),
(7, 'Rappel contrôle routier : vérifiez bien vos bordereaux et le scan GPS avant tout départ sur l''axe Yaoundé.', '2026-12-16 09:05:00'),
(5, 'Le parc B du dépôt central est prêt pour les réceptions de la matinée.', '2026-12-16 09:30:00');

-- 1. INSERTION DES UTILISATEURS VALIDÉS (IDs 1 à 8)
INSERT INTO utilisateurs (nom_complet, entreprise, telephone, mot_de_passe_hash, role, actif) VALUES
('Jean-Baptiste Mbarga', 'Société Forestière du Nyong (SFN)', '+237 677 12 34 56', 'hash_pwd_001', 'EXPLOITANT', 1),
('Alain-Pierre Ondoa', 'Bois & Scierie de Mbalmayo', '+237 699 45 78 12', 'hash_pwd_002', 'EXPLOITANT', 1),
('Ibrahim Mohamadou', 'Trans-Cameroun Grumes SARL', '+237 655 89 10 23', 'hash_pwd_003', 'TRANSPORTEUR', 1),
('Samuel Nkoum', 'Logistique Sud-Cameroun', '+237 670 33 44 55', 'hash_pwd_004', 'TRANSPORTEUR', 1),
('Chantal Abena', 'Dépôt Central Mbalmayo', '+237 691 22 66 88', 'hash_pwd_005', 'DEPOT', 1),
('Patrick Essomba', 'Scierie Moderne du Centre', '+237 678 90 11 22', 'hash_pwd_006', 'NEGOCIANT', 1),
('Inspecteur Paul Atangana', 'MINFOF - Poste Contrôle Mbalmayo', '+237 694 00 11 99', 'hash_pwd_007', 'CONTROLEUR', 1),
('Admin GWID', 'GWID Startup Cameroun', '+237 650 00 00 01', 'hash_pwd_admin', 'ADMIN', 1);

-- 2. INSERTION DES DEMANDES D'INSCRIPTION (Référence id_admin_validateur = 8 pour les traitées)
INSERT INTO demandes_inscription (
    nom_complet, entreprise, telephone, mot_de_passe_hash, role, actif,
    statut_demande, motif_rejet, id_admin_validateur, date_traitement, date_creation
) VALUES
('Rodrigue Mvondo', 'Exploitation Forestière de Ngomedzap', '+237 674 18 92 10', 'hash_req_101', 'EXPLOITANT', 0, 'EN_ATTENTE', NULL, NULL, NULL, '2026-12-14 09:15:00'),
('Aminatou Bello', 'Transport Express du So''o SARL', '+237 696 54 31 08', 'hash_req_102', 'TRANSPORTEUR', 0, 'EN_ATTENTE', NULL, NULL, NULL, '2026-12-14 14:40:00'),
('Théophile Zambo', 'Parc à Bois d''Akono', '+237 651 77 29 44', 'hash_req_103', 'DEPOT', 0, 'EN_ATTENTE', NULL, NULL, NULL, '2026-12-15 07:20:00'),
('Clarisse Ngo Bikoi', 'Cameroon Timber Export Ltd', '+237 680 12 65 90', 'hash_req_104', 'NEGOCIANT', 0, 'EN_ATTENTE', NULL, NULL, NULL, '2026-12-15 07:55:00'),
('Moussa Abdoulaye', 'Convoi Forestier du Sud', '+237 658 41 20 99', 'hash_req_105', 'TRANSPORTEUR', 0, 'EN_ATTENTE', NULL, NULL, NULL, '2026-12-15 08:10:00'),
('Gaston Etoa', 'Coopérative Sylvicole de Dzeng', '+237 671 09 88 32', 'hash_req_106', 'EXPLOITANT', 1, 'APPROUVEE', NULL, 8, '2026-12-13 11:05:00', '2026-12-12 16:30:00'),
('Hervé Kamga', 'Société Anonyme Sans Permis', '+237 690 44 11 77', 'hash_req_107', 'EXPLOITANT', 0, 'REJETEE', 'Numéro de permis forestier (UFA/VC) invalide auprès du MINFOF', 8, '2026-12-13 15:20:00', '2026-12-13 10:10:00');

-- 3. INSERTION DES SITES ET PARCELLES (IDs 1 à 6)
INSERT INTO sites (nom_site, type_site, region, localite, numero_permis, quota_autorise_m3, latitude, longitude) VALUES
('UFA 09-024 Parcelle Nord', 'PARCELLE_FORET', 'Centre', 'Mbalmayo - Ngomedzap', 'PERM-2026-0891', 1500.0, 3.4512, 11.4125),
('Vente de Coupe Nkolmetet', 'PARCELLE_FORET', 'Centre', 'Mbalmayo - Nkolmetet', 'VC-2026-0412', 850.0, 3.3980, 11.6102),
('Parc de Chargement Zamakoe', 'PARC_CHARGEMENT', 'Centre', 'Mbalmayo', NULL, NULL, 3.5167, 11.5000),
('Dépôt de Transit Gare Mbalmayo', 'DEPOT_TRANSIT', 'Centre', 'Mbalmayo', NULL, NULL, 3.5210, 11.5045),
('Scierie Industrielle de Nkolbisson', 'USINE_SCIERIE', 'Centre', 'Yaoundé', NULL, NULL, 3.8689, 11.4512),
('Terminal Bois Port de Douala', 'PORT_EXPORT', 'Littoral', 'Douala', NULL, NULL, 4.0511, 9.7085);

-- 4. INSERTION DES LOTS DE BOIS (IDs 1 à 12 — Respecte id_parcelle_origine IN (1,2) et id_exploitant IN (1,2))
INSERT INTO lots_bois (
    code_lot_unique, qr_code_hash, essence, volume_m3, nombre_pieces, dimensions,
    id_parcelle_origine, id_exploitant, date_coupe, statut_actuel, id_detenteur_actuel,
    photo_lot_path, observations, statut_sync
) VALUES
('GWID-2026-MBM-0001', 'QR_9f86d081884c7d659a2feaa0c55ad015', 'Ayous', 24.5, 6, 'Long: 6.5m, Diam: 85cm', 1, 1, '2026-12-01', 'LIVRE', 6, '/storage/gwid/lot_0001.jpg', 'Grumes saines, écorçage propre', 'SYNCHRONISE'),
('GWID-2026-MBM-0002', 'QR_4b227777d4dd1fc61c6f884f48641d02', 'Sapelli', 32.0, 8, 'Long: 6.0m, Diam: 90cm', 1, 1, '2026-12-02', 'EN_STOCK', 5, '/storage/gwid/lot_0002.jpg', 'Qualité export A', 'SYNCHRONISE'),
('GWID-2026-MBM-0003', 'QR_ef2d127de37b942baad06145e54b0c61', 'Tali', 18.8, 5, 'Long: 5.5m, Diam: 78cm', 2, 2, '2026-12-04', 'EN_TRANSIT', 3, '/storage/gwid/lot_0003.jpg', 'En route vers dépôt Mbalmayo', 'SYNCHRONISE'),
('GWID-2026-MBM-0004', 'QR_e7f6c011776e8db7cd330b54174fd76f', 'Azobé', 28.4, 7, 'Long: 6.0m, Diam: 82cm', 2, 2, '2026-12-05', 'EN_FORET', 2, '/storage/gwid/lot_0004.jpg', 'Attente grumier', 'EN_ATTENTE'),
('GWID-2026-MBM-0005', 'QR_7902699be42c8a8e46fbbb4501726517', 'Iroko', 21.2, 5, 'Long: 6.2m, Diam: 80cm', 1, 1, '2026-12-06', 'EN_TRANSFORMATION', 6, '/storage/gwid/lot_0005.jpg', 'Débitage en cours', 'SYNCHRONISE'),
('GWID-2026-MBM-0006', 'QR_2c624232cdd221771294dfbb310aca00', 'Fraké', 26.0, 9, 'Long: 5.8m, Diam: 70cm', 2, 2, '2026-12-07', 'BLOQUE', 7, '/storage/gwid/lot_0006.jpg', 'Détour détecté sur axe Yaoundé, contrôle en cours', 'SYNCHRONISE'),
('GWID-2026-MBM-0007', 'QR_19581e27de7ced00ff1ce50b2047e7a5', 'Padouk', 15.6, 4, 'Long: 5.5m, Diam: 75cm', 1, 1, '2026-12-08', 'VENDU', 6, '/storage/gwid/lot_0007.jpg', 'Lot exporté via Douala', 'SYNCHRONISE'),
('GWID-2026-MBM-0008', 'QR_4a44dc15364204a80fe80e9039455cc1', 'Okan', 35.1, 8, 'Long: 6.5m, Diam: 95cm', 2, 2, '2026-12-09', 'EN_STOCK', 5, '/storage/gwid/lot_0008.jpg', 'Stocké zone B du dépôt', 'SYNCHRONISE'),
('GWID-2026-MBM-0009', 'QR_4fc82b26aecb47d2868c4efbe3581732', 'Doussié', 19.5, 5, 'Long: 6.0m, Diam: 76cm', 1, 1, '2026-12-10', 'EN_FORET', 1, '/storage/gwid/lot_0009.jpg', 'Saisi hors connexion en forêt', 'EN_ATTENTE'),
('GWID-2026-MBM-0010', 'QR_6b51d431df5d7f141cbececcf79df3dd', 'Bibolo', 22.7, 6, 'Long: 6.0m, Diam: 81cm', 2, 2, '2026-12-11', 'EN_TRANSIT', 4, '/storage/gwid/lot_0010.jpg', 'Convoi autorisé', 'EN_ATTENTE'),
('GWID-2026-MBM-0011', 'QR_88d4266fd4e6338d13b845fcf289579d', 'Moabi', 29.8, 7, 'Long: 6.4m, Diam: 88cm', 1, 1, '2026-12-12', 'BLOQUE', 7, '/storage/gwid/lot_0011.jpg', 'Écart de cubage signalé au contrôle d''Akono', 'SYNCHRONISE'),
('GWID-2026-MBM-0012', 'QR_a1b2c3d4e5f60718293a4b5c6d7e8f90', 'Movingui', 17.4, 5, 'Long: 5.8m, Diam: 74cm', 2, 2, '2026-12-14', 'EN_STOCK', 5, '/storage/gwid/lot_0012.jpg', 'Lot prêt pour expédition portuaire', 'SYNCHRONISE');

-- 5. INSERTION DES MOUVEMENTS ET SCANS GPS
INSERT INTO mouvements_scans (
    id_lot, id_acteur_scan, id_nouveau_detenteur, action_type, id_site_depart, id_site_arrivee,
    latitude_scan, longitude_scan, precision_gps_m, immatriculation_vehicule,
    distance_parcourue_km, emission_co2_estimee_kg, horodatage_scan, alerte_incoherence, commentaire_controle, statut_sync
) VALUES
(1, 1, 1, 'CREATION_LOT', 1, 1, 3.4512, 11.4125, 4.5, NULL, 0.0, 0.0, '2026-12-01 08:30:00', 0, 'Enregistrement initial sur parcelle', 'SYNCHRONISE'),
(1, 1, 3, 'CHARGEMENT', 1, 4, 3.4515, 11.4128, 5.0, 'CE-458-KL', 0.0, 0.0, '2026-12-02 10:15:00', 0, 'Chargement sur grumier', 'SYNCHRONISE'),
(1, 5, 5, 'ARRIVEE_DEPOT', 1, 4, 3.5210, 11.5045, 3.2, 'CE-458-KL', 18.5, 48.2, '2026-12-02 12:05:00', 0, 'Réception conforme au dépôt Mbalmayo', 'SYNCHRONISE'),
(1, 6, 6, 'LIVRAISON_FINALE', 4, 5, 3.8689, 11.4512, 3.0, 'CE-892-MN', 52.0, 135.4, '2026-12-04 15:40:00', 0, 'Livraison scierie Nkolbisson', 'SYNCHRONISE'),
(2, 1, 1, 'CREATION_LOT', 1, 1, 3.4520, 11.4130, 4.8, NULL, 0.0, 0.0, '2026-12-02 09:00:00', 0, 'Abattage et cubage validés', 'SYNCHRONISE'),
(2, 5, 5, 'ARRIVEE_DEPOT', 1, 4, 3.5210, 11.5045, 3.5, 'LT-712-AB', 19.0, 62.5, '2026-12-03 14:20:00', 0, 'Mise en stock parc B', 'SYNCHRONISE'),
(6, 2, 2, 'CREATION_LOT', 2, 2, 3.3980, 11.6102, 5.2, NULL, 0.0, 0.0, '2026-12-07 07:45:00', 0, 'Lot enregistré à Nkolmetet', 'SYNCHRONISE'),
(6, 7, 7, 'CONTROLE_ROUTIER', 2, 4, 3.6850, 11.5520, 4.0, 'CE-104-XY', 45.0, 112.0, '2026-12-08 11:30:00', 1, 'ALERTE : Véhicule intercepté hors itinéraire déclaré Mbalmayo', 'SYNCHRONISE'),
(7, 1, 1, 'CREATION_LOT', 1, 1, 3.4518, 11.4129, 4.1, NULL, 0.0, 0.0, '2026-12-08 08:10:00', 0, 'Lot Padouk export', 'SYNCHRONISE'),
(7, 6, 6, 'LIVRAISON_FINALE', 4, 6, 4.0511, 9.7085, 2.8, 'LT-990-ZZ', 285.0, 740.8, '2026-12-10 16:50:00', 0, 'Arrivée terminal bois Port de Douala', 'SYNCHRONISE'),
(9, 1, 1, 'CREATION_LOT', 1, 1, 3.4530, 11.4140, 6.0, NULL, 0.0, 0.0, '2026-12-10 13:15:00', 0, 'Zone sans réseau - Enregistré en local', 'EN_ATTENTE'),
(10, 4, 4, 'DEPART_TRANSPORT', 2, 4, 3.4010, 11.6080, 4.5, 'CE-331-PR', 5.0, 14.2, '2026-12-11 09:20:00', 0, 'Départ parcelle vers Mbalmayo', 'EN_ATTENTE'),
(11, 1, 1, 'CREATION_LOT', 1, 1, 3.4519, 11.4127, 3.9, NULL, 0.0, 0.0, '2026-12-12 08:00:00', 0, 'Abattage UFA 09-024', 'SYNCHRONISE'),
(11, 7, 7, 'CONTROLE_ROUTIER', 1, 4, 3.5812, 11.3590, 3.4, 'CE-774-BG', 24.0, 68.5, '2026-12-13 10:45:00', 1, 'ALERTE : Volume mesuré inférieur de 18% au bordereau initial', 'SYNCHRONISE'),
(12, 2, 5, 'ARRIVEE_DEPOT', 2, 4, 3.5210, 11.5045, 3.1, 'LT-509-CD', 22.0, 54.0, '2026-12-14 16:10:00', 0, 'Réception validée au dépôt de gare', 'SYNCHRONISE');

-- 6. INSERTION DES CERTIFICATS DE TRAÇABILITÉ
INSERT INTO certificats_tracabilite (numero_certificat, id_lot, norme_conformite, empreinte_carbone_totale_kg, url_pdf_genere) VALUES
('CERT-GWID-EUDR-2026-001', 1, 'EUDR', 183.6, '/exports/CERT-GWID-EUDR-2026-001.pdf'),
('CERT-GWID-FLEGT-2026-007', 7, 'APV_FLEGT', 740.8, '/exports/CERT-GWID-FLEGT-2026-007.pdf'),
('CERT-GWID-FSC-2026-012', 12, 'FSC', 54.0, '/exports/CERT-GWID-FSC-2026-012.pdf');
