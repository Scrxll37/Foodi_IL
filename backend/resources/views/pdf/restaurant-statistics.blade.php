<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Rapport Financier - {{ $restaurantName }}</title>
    <style>
        @page {
            margin: 28px 32px;
        }
        body {
            font-family: 'DejaVu Sans', sans-serif;
            color: #0B1020;
            font-size: 11px;
            line-height: 1.45;
            margin: 0;
            padding: 0;
        }
        .header-table {
            width: 100%;
            border-bottom: 2px solid #FF5A00;
            padding-bottom: 14px;
            margin-bottom: 20px;
        }
        .brand {
            font-size: 20px;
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
        .meta-right strong {
            color: #0B1020;
            font-size: 12px;
        }
        .kpi-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 10px 0;
            margin: 0 -10px 22px -10px;
        }
        .kpi-card {
            background-color: #FAF8F5;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 12px 14px;
            width: 33.33%;
            vertical-align: top;
        }
        .kpi-label {
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            color: #7A8194;
            margin-bottom: 4px;
        }
        .kpi-value {
            font-size: 17px;
            font-weight: bold;
            color: #0B1020;
        }
        .kpi-value.orange {
            color: #FF5A00;
        }
        .kpi-sub {
            font-size: 9px;
            color: #12A150;
            margin-top: 3px;
        }
        .section-title {
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #0B1020;
            border-left: 3px solid #FF5A00;
            padding-left: 8px;
            margin: 18px 0 10px 0;
        }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
        }
        table.data-table th {
            background-color: #0B1020;
            color: #FFFFFF;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: left;
            padding: 8px 10px;
        }
        table.data-table td {
            padding: 8px 10px;
            border-bottom: 1px solid #E2E8F0;
            font-size: 10px;
        }
        table.data-table tr:nth-child(even) td {
            background-color: #FAF8F5;
        }
        .text-right {
            text-align: right;
        }
        .status-open {
            color: #12A150;
            font-weight: bold;
        }
        .status-closed {
            color: #DC2626;
            font-weight: bold;
        }
        .rating-box {
            background-color: #FAF8F5;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 12px 14px;
            margin-bottom: 18px;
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
                        @if(file_exists(public_path('images/logo.png')))
                            <td style="padding-right: 10px; vertical-align: middle;">
                                <img src="{{ public_path('images/logo.png') }}" alt="Foodi" style="width: 34px; height: 34px;">
                            </td>
                        @endif
                        <td style="vertical-align: middle;">
                            <div class="brand">Foodi <span>Partner</span></div>
                            <div class="badge">{{ $isSiege ? 'Rapport Consolidé Siège' : 'Rapport Branche' }}</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="meta-right">
                <strong>{{ $restaurantName }}</strong><br>
                Périmètre : {{ $scopeLabel }}<br>
                Période : {{ $periodLabel }}<br>
                Généré le {{ $generatedAt }}
            </td>
        </tr>
    </table>

    <table class="kpi-table">
        <tr>
            <td class="kpi-card">
                <div class="kpi-label">Revenus Nets Plats</div>
                <div class="kpi-value orange">{{ number_format($totalFoodSales, 2, ',', ' ') }} DH</div>
                <div class="kpi-sub">100% part restaurant</div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">Commandes Valides</div>
                <div class="kpi-value">{{ $orderCount }}</div>
                <div class="kpi-sub" style="color: #7A8194;">Hors annulées / refusées</div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">Panier Moyen</div>
                <div class="kpi-value">{{ number_format($avgBasket, 2, ',', ' ') }} DH</div>
                <div class="kpi-sub" style="color: #7A8194;">Moyenne par commande</div>
            </td>
        </tr>
    </table>

    @if(!empty($branchBreakdown) && count($branchBreakdown) > 0)
        <div class="section-title">Répartition par branche</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Branche</th>
                    <th>Quartier</th>
                    <th>Statut</th>
                    <th class="text-right">Commandes</th>
                    <th class="text-right">Revenus Plats</th>
                </tr>
            </thead>
            <tbody>
                @foreach($branchBreakdown as $branch)
                    <tr>
                        <td><strong>{{ $branch['name'] }}</strong></td>
                        <td>{{ $branch['neighborhood'] ?? 'Agadir' }}</td>
                        <td>
                            @if(!empty($branch['isOpen']))
                                <span class="status-open">Ouverte</span>
                            @else
                                <span class="status-closed">Fermée</span>
                            @endif
                        </td>
                        <td class="text-right">{{ $branch['orderCount'] }}</td>
                        <td class="text-right"><strong>{{ number_format($branch['revenue'], 2, ',', ' ') }} DH</strong></td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="section-title">Satisfaction & Avis Clients Vérifiés</div>
    <div class="rating-box">
        <strong>Note globale :</strong>
        {{ $rating !== null ? number_format($rating, 1) . ' / 5' : 'Aucune note' }}
        &nbsp;&bull;&nbsp;
        <strong>Avis vérifiés :</strong> {{ $reviewCount }}
    </div>

    @if(!empty($recentOrders) && count($recentOrders) > 0)
        <div class="section-title">Détail des dernières commandes validées</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Réf.</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Articles</th>
                    <th class="text-right">Montant Plats</th>
                </tr>
            </thead>
            <tbody>
                @foreach($recentOrders as $order)
                    <tr>
                        <td><strong>#{{ $order['id'] }}</strong></td>
                        <td>{{ $order['date'] ?? '-' }}</td>
                        <td>{{ $order['customerName'] ?? 'Client' }}</td>
                        <td>{{ $order['itemsSummary'] ?? '-' }}</td>
                        <td class="text-right"><strong>{{ number_format($order['amount'], 2, ',', ' ') }} DH</strong></td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

 <div class="footer">
        Document généré depuis l'espace partenaire Foodi &bull; {{ $restaurantName }} &bull; Powered By Faical Benouchen
    </div>

</body>
</html>