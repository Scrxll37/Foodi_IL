<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Récépissé Partenaire - {{ $restaurantName }}</title>
    <style>
        @page {
            margin: 26px 30px;
        }
        body {
            font-family: 'DejaVu Sans', sans-serif;
            color: #0B1020;
            font-size: 10.5px;
            line-height: 1.45;
            margin: 0;
            padding: 0;
        }
        .header-table {
            width: 100%;
            border-bottom: 2px solid #FF5A00;
            padding-bottom: 12px;
            margin-bottom: 18px;
        }
        .brand {
            font-size: 19px;
            font-weight: bold;
            color: #0B1020;
        }
        .brand span {
            color: #FF5A00;
        }
        .badge {
            display: inline-block;
            background-color: #FFF3EA;
            color: #FF5A00;
            font-size: 9px;
            font-weight: bold;
            padding: 3px 8px;
            border-radius: 4px;
            text-transform: uppercase;
            margin-top: 4px;
        }
        .meta-right {
            text-align: right;
            font-size: 10px;
            color: #7A8194;
        }
        .status-banner {
            background-color: #FFF3EA;
            border: 1px solid #FED7AA;
            border-radius: 8px;
            padding: 10px 14px;
            margin-bottom: 18px;
            color: #9A3412;
            font-size: 10px;
        }
        .section-title {
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            color: #0B1020;
            border-left: 3px solid #FF5A00;
            padding-left: 8px;
            margin: 16px 0 8px 0;
        }
        table.summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        table.summary-table td {
            padding: 7px 10px;
            border: 1px solid #E2E8F0;
            font-size: 10px;
        }
        table.summary-table td.label {
            width: 34%;
            background-color: #FAF8F5;
            font-weight: bold;
            color: #3B4256;
        }
        .verified-pill {
            color: #12A150;
            font-weight: bold;
        }
        .footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            border-top: 1px solid #E2E8F0;
            padding-top: 8px;
            font-size: 9px;
            color: #7A8194;
            text-align: center;
        }
    </style>
</head>
<body>

    <table class="header-table">
        <tr>
            <td>
                <table style="border-collapse: collapse;">
                    <tr>
                        @if(!empty($logoBase64))
                            <td style="padding-right: 10px; vertical-align: middle;">
                                <img src="{{ $logoBase64 }}" alt="Foodi" style="width: 34px; height: 34px;">
                            </td>
                        @endif
                        <td style="vertical-align: middle;">
                            <div class="brand">Foodi <span>Partner</span></div>
                            <div class="badge">Récépissé Officiel de Candidature</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="meta-right">
                <strong style="color: #0B1020; font-size: 12px;">Dossier #{{ $reference }}</strong><br>
                Date de dépôt : {{ $submittedAt }}<br>
                Statut : En cours d'examen
            </td>
        </tr>
    </table>

    <div class="status-banner">
        <strong>Accusé de réception :</strong> Votre demande d'adhésion au réseau Foodi Agadir a bien été enregistrée après vérification de votre adresse e-mail. Notre équipe conformité validera vos justificatifs sous 24 à 48h ouvrées.
    </div>

    <div class="section-title">1. Informations de l'Établissement</div>
    <table class="summary-table">
        <tr>
            <td class="label">Nom commercial</td>
            <td><strong>{{ $restaurantName }}</strong></td>
        </tr>
        <tr>
            <td class="label">Spécialité culinaire</td>
            <td>{{ $cuisine }}</td>
        </tr>
        <tr>
            <td class="label">Quartier & Adresse</td>
            <td>{{ $neighborhood }} — {{ $address }}</td>
        </tr>
        <tr>
            <td class="label">Téléphone établissement</td>
            <td>{{ $phone }}</td>
        </tr>
        <tr>
            <td class="label">E-mail professionnel</td>
            <td>{{ $email }} <span class="verified-pill">(Vérifié par OTP ✓)</span></td>
        </tr>
        <tr>
            <td class="label">Horaires & Préparation</td>
            <td>{{ $openingHours }} &bull; Temps moyen : {{ $avgPrepMinutes }} min</td>
        </tr>
    </table>

    <div class="section-title">2. Responsable & Données Juridiques</div>
    <table class="summary-table">
        <tr>
            <td class="label">Gérant / Représentant</td>
            <td><strong>{{ $managerName }}</strong> (CIN : {{ $managerCin }})</td>
        </tr>
        <tr>
            <td class="label">Téléphone portable direct</td>
            <td>{{ $managerPhone }}</td>
        </tr>
        <tr>
            <td class="label">Registre du Commerce (RC)</td>
            <td>{{ $rcNumber }}</td>
        </tr>
        <tr>
            <td class="label">Identifiant Commun (ICE)</td>
            <td>{{ $iceNumber }}</td>
        </tr>
        @if(!empty($ibanRib))
            <tr>
                <td class="label">RIB Bancaire (Reversements)</td>
                <td>{{ $ibanRib }}</td>
            </tr>
        @endif
    </table>

    <div class="section-title">3. Pièces & Visuels Transmis</div>
    <table class="summary-table">
        <tr>
            <td class="label">Logo officiel</td>
            <td class="verified-pill">Joint au dossier ✓</td>
        </tr>
        <tr>
            <td class="label">Photo façade / salle</td>
            <td class="verified-pill">Jointe au dossier ✓</td>
        </tr>
        <tr>
            <td class="label">Carte / Menu complet</td>
            <td class="verified-pill">Joint au dossier ✓</td>
        </tr>
    </table>

    <div class="footer">
        Récépissé généré automatiquement par Foodi Agadir &bull; {{ $restaurantName }} &bull; dev by faical
    </div>

</body>
</html>