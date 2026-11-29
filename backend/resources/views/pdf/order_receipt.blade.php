<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Reçu de Commande #{{ $orderNumber }}</title>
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
            background-color: #ECFDF5;
            color: #12A150;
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
        .info-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
        }
        .info-grid td {
            width: 50%;
            vertical-align: top;
            padding: 10px 12px;
            background-color: #FAF8F5;
            border: 1px solid #E2E8F0;
        }
        .info-title {
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            color: #7A8194;
            margin-bottom: 4px;
        }
        .info-main {
            font-size: 11.5px;
            font-weight: bold;
            color: #0B1020;
            margin-bottom: 2px;
        }
        .section-title {
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            color: #0B1020;
            border-left: 3px solid #FF5A00;
            padding-left: 8px;
            margin: 14px 0 8px 0;
        }
        table.items-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        table.items-table th {
            background-color: #0B1020;
            color: #FFFFFF;
            text-align: left;
            padding: 7px 10px;
            font-size: 9.5px;
            text-transform: uppercase;
        }
        table.items-table th.right,
        table.items-table td.right {
            text-align: right;
        }
        table.items-table th.center,
        table.items-table td.center {
            text-align: center;
        }
        table.items-table td {
            padding: 8px 10px;
            border-bottom: 1px solid #E2E8F0;
            font-size: 10px;
        }
        table.totals-table {
            width: 46%;
            margin-left: 54%;
            border-collapse: collapse;
            margin-top: 6px;
        }
        table.totals-table td {
            padding: 6px 10px;
            font-size: 10px;
            border-bottom: 1px solid #E2E8F0;
        }
        table.totals-table tr.grand-total td {
            background-color: #FFF3EA;
            color: #0B1020;
            font-weight: bold;
            font-size: 12px;
            border-top: 2px solid #FF5A00;
            border-bottom: 2px solid #FF5A00;
        }
        table.totals-table tr.grand-total td.amount {
            color: #FF5A00;
        }
        .payment-box {
            margin-top: 16px;
            padding: 10px 14px;
            background-color: #FAF8F5;
            border: 1px solid #E2E8F0;
            border-radius: 6px;
            font-size: 10px;
            color: #3B4256;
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
                            <div class="brand">Foodi <span>Agadir</span></div>
                            <div class="badge">Reçu Officiel • Commande Livrée ✓</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="meta-right">
                <strong style="color: #0B1020; font-size: 12px;">Commande #{{ $orderNumber }}</strong><br>
                Date commande : {{ $orderedAt }}<br>
                @if(!empty($deliveredAt))
                    Livrée le : {{ $deliveredAt }}
                @endif
            </td>
        </tr>
    </table>

    <table class="info-grid">
        <tr>
            <td>
                <div class="info-title">Établissement Partenaire</div>
                <div class="info-main">{{ $restaurantName }}</div>
                @if(!empty($restaurantAddress))
                    <div>{{ $restaurantAddress }}</div>
                @endif
                @if(!empty($restaurantIce))
                    <div style="color: #7A8194; font-size: 9px; margin-top: 3px;">ICE : {{ $restaurantIce }}</div>
                @endif
            </td>
            <td>
                <div class="info-title">Client & Livraison</div>
                <div class="info-main">{{ $customerName }}</div>
                @if(!empty($customerPhone))
                    <div>Tél : {{ $customerPhone }}</div>
                @endif
                @if(!empty($deliveryAddress))
                    <div>Adresse : {{ $deliveryAddress }}</div>
                @endif
            </td>
        </tr>
    </table>

    <div class="section-title">Détail des Articles Commandés</div>
    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 52%;">Article</th>
                <th class="center" style="width: 12%;">Qté</th>
                <th class="right" style="width: 18%;">Prix Unit.</th>
                <th class="right" style="width: 18%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach($items as $item)
                <tr>
                    <td>
                        <strong>{{ $item['name'] }}</strong>
                        @if(!empty($item['notes']))
                            <div style="font-size: 9px; color: #7A8194;">{{ $item['notes'] }}</div>
                        @endif
                    </td>
                    <td class="center">{{ $item['quantity'] }}</td>
                    <td class="right">{{ number_format((float) $item['unitPrice'], 2, '.', ' ') }} MAD</td>
                    <td class="right"><strong>{{ number_format((float) $item['lineTotal'], 2, '.', ' ') }} MAD</strong></td>
                </tr>
            @endforeach
        </tbody>
    </table>

   <table class="totals-table">
        <tr>
            <td>Sous-total articles</td>
            <td style="text-align: right;">{{ number_format((float) $subtotal, 2, '.', ' ') }} DH</td>
        </tr>
        <tr>
            <td>Frais de livraison</td>
            <td style="text-align: right;">{{ (float) $deliveryFee > 0 ? number_format((float) $deliveryFee, 2, '.', ' ') . ' DH' : 'Gratuite' }}</td>
        </tr>
        @if(!empty($smallOrderFee) && (float) $smallOrderFee > 0)
            <tr>
                <td>Frais petite commande</td>
                <td style="text-align: right;">{{ number_format((float) $smallOrderFee, 2, '.', ' ') }} DH</td>
            </tr>
        @endif
        @if(!empty($tipAmount) && (float) $tipAmount > 0)
            <tr>
                <td>Pourboire livreur</td>
                <td style="text-align: right;">{{ number_format((float) $tipAmount, 2, '.', ' ') }} DH</td>
            </tr>
        @endif
        <tr class="grand-total">
            <td>Total Payé (TTC)</td>
            <td class="amount" style="text-align: right;">{{ number_format((float) $totalAmount, 2, '.', ' ') }} DH</td>
        </tr>
    </table>

    <div class="payment-box">
        <strong>Mode de règlement :</strong> {{ $paymentMethod }} &bull;
        <strong>Statut :</strong> Payé & Livré
        @if(!empty($driverName))
            &bull; <strong>Coursier :</strong> {{ $driverName }}
        @endif
    </div>

    <div class="footer">
        Merci d'avoir commandé sur Foodi Agadir &bull; Document généré automatiquement &bull; {{ $orderNumber }}
    </div>

</body>
</html>