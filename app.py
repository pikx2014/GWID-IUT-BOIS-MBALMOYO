from flask import Flask , render_template , redirect , session , url_for , request, jsonify , flash
import sqlite3 
from datetime import datetime 
import socket


import os
import sys


def chemin_ressource(chemin_relatif):
    """Trouve les dossiers templates et static même après compilation en .exe."""
    if hasattr(sys, '_MEIPASS'):
        return os.path.join(sys._MEIPASS, chemin_relatif)
    return os.path.join(os.path.abspath("."), chemin_relatif)



id_utlisateur = None


class user_connect:
    def __init__( self , id , role , password):
     self.id = id 
     self.poste = role 
     self.password = password

# Fonction de connexion (assurez-vous qu'elle utilise sqlite3.Row)
def get_db_connection():
    conn = sqlite3.connect('base_de_donne/GWID.db')
    conn.row_factory = sqlite3.Row
    return conn




 
app = Flask(__name__)

app.secret_key = "cle_secrete_gwid_cameroun_2026"

@app.route("/")
def acceuille ():
    return  render_template ("index.html")



#nouvelle arrivant tout  premier contact avec la plateforme 




#utilisateur donc la demamde a ete valider par l'administrateur et qui ce connecter 
@app.route("/connection" , methods=["GET"])
def connect ():
    return  render_template ("connection.html")



#block content 
@app.route("/base" , methods=["GET"])
def base():
    return  render_template ("squelete.html")

#block content  2 
@app.route("/my_page" , methods=["GET"])
def home():
    return  render_template ("squelete.html")


@app.route('/inscription', methods=['GET', 'POST'])
def inscription():
    
            

    # Affichage du formulaire en GET
    return render_template('inscription.html')

@app.route("/demamde_enregistrement", methods=["POST"])
def demande_enregistrement():
    # 1. Récupération des champs du formulaire
    nom_complet = request.form.get('nom_complet', '').strip()
    entreprise = request.form.get('entreprise', '').strip() or None
    telephone = request.form.get('telephone', '').strip()
    role = request.form.get('role', '').strip()
    mot_de_passe = request.form.get('mot_de_passe', '')
    confirm_mot_de_passe = request.form.get('confirm_mot_de_passe', '')

    actif = int(request.form.get('actif', 0))
    date_creation = request.form.get('date_creation') or datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print("Données reçues :", (nom_complet, entreprise, telephone, role, actif, "EN_ATTENTE", date_creation))
    # 2. Vérifications de base
    roles_valides = ('EXPLOITANT', 'TRANSPORTEUR', 'DEPOT', 'NEGOCIANT', 'CONTROLEUR', 'ADMIN')
    if not nom_complet or not telephone or role not in roles_valides:
        flash("Veuillez remplir tous les champs obligatoires correctement.", "error")
        return redirect(url_for('inscription'))

    if mot_de_passe != confirm_mot_de_passe:
        flash("Les deux mots de passe ne correspondent pas.", "error")
        return redirect(url_for('inscription'))


    

    

    conn = get_db_connection()
    try:
        # 4. Vérifier si le numéro existe déjà
        existe_demande = conn.execute(
            "SELECT id_inscription FROM demandes_inscription WHERE telephone = ? AND statut_demande = 'EN_ATTENTE'",
            (telephone,)
        ).fetchone()

        existe_user = conn.execute(
            "SELECT id_utilisateur FROM utilisateurs WHERE telephone = ?",
            (telephone,)
        ).fetchone()

        if existe_demande or existe_user:
            flash("Ce numéro de téléphone est déjà enregistré ou en cours de validation.", "error")
            return redirect(url_for('inscription'))

        # 5. Insertion dans demandes_inscription (8 colonnes = 8 valeurs, statut avec '_')
        conn.execute('''
            INSERT INTO demandes_inscription (
                nom_complet, entreprise, telephone, mot_de_passe_hash,
                role, actif, statut_demande, date_creation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (nom_complet, entreprise, telephone, mot_de_passe, role, actif, "EN_ATTENTE", date_creation))

        conn.commit()
        flash("Votre demande d'inscription a été envoyée et est en attente de validation.", "success")
        return redirect(url_for('inscription'))

    except sqlite3.Error as e:
        conn.rollback()
        flash(f"Erreur base de données : {e}", "error")
        return redirect(url_for('inscription'))

    finally:
        conn.close()
    





@app.route("/profils_connect", methods=["POST"])
def gestion_des_profils_de_connection():
    # 1. Récupération des données du formulaire connection.html
    raw_identifiant = request.form.get("identifiant", "").strip().upper()
    role_choisi = request.form.get("role", "").strip()
    password_saisi = request.form.get("password", "")

    # Nettoyage de l'identifiant (accepte "001" ou "GWID-001")
    clean_id = raw_identifiant.replace("GWID-", "").strip()

    if not clean_id.isdigit() or not password_saisi:
        flash("Veuillez saisir votre identifiant et votre mot de passe.", "error")
        return redirect(url_for("connect"))

    id_utilisateur = int(clean_id)

    # 2. Recherche de l'utilisateur actif dans SQLite
    conn = get_db_connection()
    row = conn.execute(
        "SELECT * FROM utilisateurs WHERE id_utilisateur = ? AND actif = 1",
        (id_utilisateur,)
    ).fetchone()
    conn.close()

    if not row:
        flash("Identifiant introuvable ou compte pas encore validé par l'administrateur.", "error")
        return redirect(url_for("connect"))

    data_user = dict(row)
    mot_de_passe_db = data_user.get("mot_de_passe_hash", "")
    role_reel = data_user.get("role", "")

    # 3. Vérification directe du mot de passe
    if mot_de_passe_db != password_saisi:
        flash("Mot de passe incorrect.", "error")
        return redirect(url_for("connect"))

    # 4. Contrôle du rôle selon le profil
    if role_reel == "ADMIN":
        if role_choisi not in ("", "ADMIN"):
            flash("Pour un compte ADMIN, sélectionnez 'ADMIN' ou laissez le rôle vide pour accéder au Dashboard.", "error")
            return redirect(url_for("connect"))
    else:
        if not role_choisi or role_choisi != role_reel:
            flash("Veuillez sélectionner le rôle correspondant à votre compte.", "error")
            return redirect(url_for("connect"))

    # 5. Enregistrement en session Flask
    session["user_id"] = id_utilisateur
    session["user_role"] = role_reel
    session["nom_complet"] = data_user.get("nom_complet")

    # 6. Redirection finale
    if role_reel == "ADMIN" and role_choisi == "ADMIN":
        return redirect(url_for("adminHome"))
    else:
        return dashbord(id_utilisateur)

            
  
    
    






@app.route("/admin")
def adminHome():
    conn = get_db_connection()

    # 1. Récupération des demandes d'inscription
    demandes_rows = conn.execute("""
        SELECT id_inscription, nom_complet, entreprise, telephone, role,
               strftime('%Y-%m-%d %H:%M', date_creation) AS date_creation,
               statut_demande, motif_rejet
        FROM demandes_inscription
        ORDER BY id_inscription DESC
    """).fetchall()

    # 2. Récupération des utilisateurs validés
    users_rows = conn.execute("""
        SELECT id_utilisateur AS id, nom_complet, entreprise, telephone, role, actif
        FROM utilisateurs
        WHERE actif = 1
        ORDER BY id_utilisateur ASC
    """).fetchall()

    # 3. Récupération des alertes (lots bloqués ou mouvements avec alerte_incoherence = 1)
    alertes_rows = conn.execute("""
        SELECT l.id_lot,
               l.code_lot_unique AS code,
               l.essence || ' (' || l.volume_m3 || ' m³)' AS essence,
               0.85 AS probabilite_fraude,
               COALESCE(m.commentaire_controle, l.observations) AS motif,
               l.statut_actuel AS statut
        FROM lots_bois l
        LEFT JOIN mouvements_scans m ON l.id_lot = m.id_lot AND m.alerte_incoherence = 1
        WHERE l.statut_actuel = 'BLOQUE' OR m.alerte_incoherence = 1
        GROUP BY l.id_lot
    """).fetchall()

    # 4. Récupération de tous les lots de bois avec le nom de leur parcelle d'origine
    lots_rows = conn.execute("""
        SELECT l.code_lot_unique AS code,
               l.essence,
               CAST(l.volume_m3 AS TEXT) AS volume,
               s.nom_site AS origine,
               l.statut_actuel AS statut,
               l.statut_sync AS sync
        FROM lots_bois l
        JOIN sites s ON l.id_parcelle_origine = s.id_site
        ORDER BY l.id_lot ASC
    """).fetchall()

    # 5. Calcul dynamique des KPI globaux
    kpi_stats = conn.execute("""
        SELECT COUNT(*) AS total_lots,
               COALESCE(SUM(volume_m3), 0) AS total_volume
        FROM lots_bois
    """).fetchone()

    carbone_stats = conn.execute("""
        SELECT COALESCE(SUM(emission_co2_estimee_kg), 0) AS total_co2
        FROM mouvements_scans
    """).fetchone()

    conn.close()

    # Assemblage de l'objet exactement au format attendu par admin-app.js
    admin_state_data = {
        "demandesInscription": [dict(row) for row in demandes_rows],
        "utilisateursValides": [dict(row) for row in users_rows],
        "alertesIA": [dict(row) for row in alertes_rows],
        "lotsBois": [dict(row) for row in lots_rows]
    }

    return render_template(
        "AdminHome.html",
        admin_state=admin_state_data,
        total_lots=kpi_stats["total_lots"],
        total_volume=round(kpi_stats["total_volume"], 1),
        total_co2=round(carbone_stats["total_co2"], 1)
    )


# --- ROUTES API POUR ENREGISTRER LES DÉCISIONS DE L'ADMIN EN BASE ---

@app.route("/admin/approuver/<int:id_inscription>", methods=["POST"])
def approuver_inscription(id_inscription):
    conn = get_db_connection()
    demande = conn.execute("SELECT * FROM demandes_inscription WHERE id_inscription = ?", (id_inscription,)).fetchone()
    if demande:
        # 1. Insertion dans la table utilisateurs
        conn.execute("""
            INSERT INTO utilisateurs (nom_complet, entreprise, telephone, mot_de_passe_hash, role, actif)
            VALUES (?, ?, ?, ?, ?, 1)
        """, (demande["nom_complet"], demande["entreprise"], demande["telephone"], demande["mot_de_passe_hash"], demande["role"]))
        # 2. Mise à jour du statut de la demande
        conn.execute("""
            UPDATE demandes_inscription
            SET statut_demande = 'APPROUVEE', actif = 1, id_admin_validateur = 8, date_traitement = CURRENT_TIMESTAMP
            WHERE id_inscription = ?
        """, (id_inscription,))
        conn.commit()
    conn.close()
    return jsonify({"status": "ok"})

@app.route("/admin/rejeter/<int:id_inscription>", methods=["POST"])
def rejeter_inscription(id_inscription):
    motif = request.json.get("motif", "Dossier non conforme")
    conn = get_db_connection()
    conn.execute("""
        UPDATE demandes_inscription
        SET statut_demande = 'REJETEE', motif_rejet = ?, id_admin_validateur = 8, date_traitement = CURRENT_TIMESTAMP
        WHERE id_inscription = ?
    """, (motif, id_inscription))
    conn.commit()
    conn.close()
    return jsonify({"status": "ok"})

@app.route("/admin/debloquer/<int:id_lot>", methods=["POST"])
def debloquer_lot(id_lot):
    conn = get_db_connection()
    conn.execute("UPDATE lots_bois SET statut_actuel = 'EN_TRANSIT' WHERE id_lot = ?", (id_lot,))
    conn.commit()
    conn.close()
    return jsonify({"status": "ok"})


@app.route('/dashbord')
def dashbord(id):
  # Simulation de session utilisateur si non connecté (ex: ID 1 = Jean-Baptiste Mbarga)
  

  conn = get_db_connection()
  user = conn.execute(
      'SELECT * FROM utilisateurs WHERE id_utilisateur = ?', (id,)
  ).fetchone()

  # Récupération des statistiques clés
  stats = conn.execute("""
        SELECT 
            COUNT(*) as total_lots,
            SUM(CASE WHEN statut_actuel = 'EN_TRANSIT' THEN 1 ELSE 0 END) as en_transit,
            SUM(CASE WHEN statut_actuel = 'BLOQUE' THEN 1 ELSE 0 END) as bloques,
            ROUND(SUM(volume_m3), 1) as volume_total
        FROM lots_bois
    """).fetchone()

  # Fil d'activité : derniers mouvements GPS et lots
  fil_activite = conn.execute("""
        SELECT 
            m.id_mouvement, m.action_type, m.horodatage_scan, m.immatriculation_vehicule,
            m.distance_parcourue_km, m.emission_co2_estimee_kg, m.alerte_incoherence,
            m.commentaire_controle, m.latitude_scan, m.longitude_scan,
            l.code_lot_unique, l.essence, l.volume_m3, l.statut_actuel,
            u.nom_complet AS acteur_nom, u.role AS acteur_role, u.entreprise AS acteur_entreprise,
            s_dep.nom_site AS site_depart, s_arr.nom_site AS site_arrivee
        FROM mouvements_scans m
        JOIN lots_bois l ON m.id_lot = l.id_lot
        JOIN utilisateurs u ON m.id_acteur_scan = u.id_utilisateur
        LEFT JOIN sites s_dep ON m.id_site_depart = s_dep.id_site
        LEFT JOIN sites s_arr ON m.id_site_arrivee = s_arr.id_site
        ORDER BY m.horodatage_scan DESC
        LIMIT 20
    """).fetchall()

  # Sites et lots pour les formulaires d'action rapide
  sites = conn.execute('SELECT id_site, nom_site, type_site FROM sites').fetchall()
  lots = conn.execute(
      'SELECT id_lot, code_lot_unique, essence, statut_actuel FROM lots_bois'
      ' ORDER BY id_lot DESC'
  ).fetchall()

  # Historique initial du tchat global
  messages = conn.execute("""
        SELECT m.id_msg, m.contenu, m.heure, u.id_utilisateur, u.nom_complet, u.role
        FROM messages m
        JOIN utilisateurs u ON m.id_utilisateur = u.id_utilisateur
        ORDER BY m.heure ASC
        LIMIT 50
    """).fetchall()

  conn.close()

  return render_template(
      'dashboard.html',
      user=dict(user),
      stats=dict(stats),
      fil_activite=[dict(row) for row in fil_activite],
      sites=[dict(s) for s in sites],
      lots=[dict(l) for l in lots],
      messages=[dict(msg) for msg in messages],
  )


@app.route('/send_message', methods=['POST'])
def send_message():
    data = request.get_json()
    contenu = (data.get('contenu') or '').strip()
    
    # Récupération réelle de l'ID de l'utilisateur connecté en session
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({'success': False, 'error': 'Utilisateur non connecté'}), 401

    if not contenu:
        return jsonify({'success': False, 'error': 'Message vide'}), 400

    heure_actuelle = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT INTO messages (id_utilisateur, contenu, heure) VALUES (?, ?, ?)',
        (user_id, contenu, heure_actuelle),
    )
    msg_id = cursor.lastrowid
    user = conn.execute(
        'SELECT nom_complet, role FROM utilisateurs WHERE id_utilisateur = ?',
        (user_id,),
    ).fetchone()
    conn.commit()
    conn.close()

    return jsonify({
        'success': True,
        'message': {
            'id_msg': msg_id,
            'id_utilisateur': user_id,
            'nom_complet': user['nom_complet'],
            'role': user['role'],
            'contenu': contenu,
            'heure': heure_actuelle,
        },
    })



@app.route('/get_messages')
def get_messages():
  last_id = request.args.get('last_id', 0, type=int)
  conn = get_db_connection()
  rows = conn.execute(
      """
        SELECT m.id_msg, m.contenu, m.heure, u.id_utilisateur, u.nom_complet, u.role
        FROM messages m
        JOIN utilisateurs u ON m.id_utilisateur = u.id_utilisateur
        WHERE m.id_msg > ?
        ORDER BY m.heure ASC
    """,
      (last_id,),
  ).fetchall()
  conn.close()
  return jsonify([dict(r) for r in rows])


@app.route('/action_scan', methods=['POST'])
def action_scan():
    # Récupération réelle de l'ID de l'utilisateur connecté en session
    user_id = session.get("user_id")
    if not user_id:
        return redirect(url_for('connect'))

    id_lot = request.form.get('id_lot')
    action_type = request.form.get('action_type')
    id_site_arrivee = request.form.get('id_site_arrivee')
    immatriculation = request.form.get('immatriculation', '').strip() or None
    commentaire = request.form.get('commentaire', '').strip()

    # Coordonnées par défaut (Yaoundé / Mbalmayo) si GPS non transmis
    lat = request.form.get('latitude') or 3.8607
    lng = request.form.get('longitude') or 11.5205

    statut_map = {
        'CHARGEMENT': 'EN_TRANSIT',
        'DEPART_TRANSPORT': 'EN_TRANSIT',
        'ARRIVEE_DEPOT': 'EN_STOCK',
        'TRANSFORMATION': 'EN_TRANSFORMATION',
        'CONTROLE_ROUTIER': 'BLOQUE',
        'LIVRAISON_FINALE': 'LIVRE',
    }
    nouveau_statut = statut_map.get(action_type, 'EN_TRANSIT')
    alerte = 1 if action_type == 'CONTROLE_ROUTIER' else 0

    conn = get_db_connection()
    conn.execute(
        """
        INSERT INTO mouvements_scans (
            id_lot, id_acteur_scan, id_nouveau_detenteur, action_type, 
            id_site_arrivee, latitude_scan, longitude_scan, 
            immatriculation_vehicule, alerte_incoherence, commentaire_controle, statut_sync
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCHRONISE')
        """,
        (
            id_lot,
            user_id,
            user_id,
            action_type,
            id_site_arrivee,
            lat,
            lng,
            immatriculation,
            alerte,
            commentaire,
        ),
    )

    conn.execute(
        """
        UPDATE lots_bois 
        SET statut_actuel = ?, id_detenteur_actuel = ?, derniere_maj = CURRENT_TIMESTAMP
        WHERE id_lot = ?
        """,
        (nouveau_statut, user_id, id_lot),
    )

    conn.commit()
    conn.close()
    
    # Recharge directement le dashboard avec l'ID de l'utilisateur en session
    return dashbord(user_id)

@app.route("/verification_utilisateurs")
def verification_utilisateurs():
    conn = get_db_connection()
    conn.execute()
    cur = conn.cursor()

    # Sélection stricte SANS mot_de_passe_hash
    cur.execute("""
        SELECT 
            u.id_utilisateur,
            u.nom_complet,
            u.entreprise,
            u.telephone,
            u.role,
            u.actif,
            u.date_creation,
            d.date_traitement,
            admin.nom_complet AS nom_validateur
        FROM utilisateurs u
        LEFT JOIN demandes_inscription d 
            ON u.telephone = d.telephone AND d.statut_demande = 'APPROUVEE'
        LEFT JOIN utilisateurs admin 
            ON d.id_admin_validateur = admin.id_utilisateur
        ORDER BY u.id_utilisateur ASC
    """)
    utilisateurs = [dict(row) for row in cur.fetchall()]
    conn.close()

    return render_template("utilisateurs_liste.html"  , utilisateurs=utilisateurs)


import socket

def obtenir_ip_locale_hors_ligne():
    hostname = socket.gethostname()
    try:
        # Récupère toutes les adresses IPv4 locales sans nécessiter Internet
        ips = socket.gethostbyname_ex(hostname)[2]
        for ip in ips:
            if not ip.startswith("127."):
                return ip
    except Exception:
        pass
    return "127.0.0.1"

if __name__ == "__main__":
    ip_pc = obtenir_ip_locale_hors_ligne()
    print("\n" + "=" * 55)
    print(f" >>> Accès sur ce PC        : http://127.0.0.1:5000")
    print(f" >>> Accès sur terminaux  : http://{ip_pc}:5000")
    print("=" * 55 + "\n")
    app.run(host="0.0.0.0", port=5000, debug=True)
    app.run(host="0.0.0.0", port=5000, debug=True)
