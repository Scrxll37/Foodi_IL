<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Reçu Commande #{{ $orderId }}</title>
    <style>
        @page {
            margin: 24px 28px;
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
        .meta-right {
            text-align: right;
            font-size: 10px;
            color: #7A8194;
        }
        .info-box {
            background-color: #FAF8F5;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 12px 14px;
            margin-bottom: 18px;
        }
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table td {
            vertical-align: top;
            width: 50%;
            font-size: 10px;
        }
        table.items-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
        }
        table.items-table th {
            background-color: #0B1020;
            color: #FFFFFF;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: left;
            padding: 8px 10px;
        }
        table.items-table td {
            padding: 8px 10px;
            border-bottom: 1px solid #E2E8F0;
            font-size: 10px;
        }
        .text-right {
            text-align: right;
        }
        .totals-table {
            width: 240px;
            margin-left: auto;
            border-collapse: collapse;
        }
        .totals-table td {
            padding: 5px 8px;
            font-size: 10px;
        }
        .totals-table tr.grand-total td {
            border-top: 2px solid #0B1020;
            font-size: 13px;
            font-weight: bold;
            color: #FF5A00;
            padding-top: 8px;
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
                            <div class="brand">Foodi <span>Receipt</span></div>
                            <div style="font-size: 9px; color: #7A8194; text-transform: uppercase; font-weight: bold;">
                                Ticket de commande officiel
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="meta-right">
                <strong style="color: #0B1020; font-size: 13px;">Commande #{{ $orderId }}</strong><br>
                Date : {{ $date }}<br>
                Statut : {{ $statusLabel }}
            </td>
        </tr>
    </table>

    <div class="info-box">
        <table class="info-table">
            <tr>
                <td>
                    <div style="font-size: 9px; text-transform: uppercase; color: #7A8194; font-weight: bold; margin-bottom: 3px;">Restaurant</div>
                    <strong style="font-size: 11px;">{{ $restaurantName }}</strong><br>
                    @if(!empty($restaurantAddress))
                        <span style="color: #7A8194;">{{ $restaurantAddress }}</span>
                    @endif
                </td>
                <td>
                    <div style="font-size: 9px; text-transform: uppercase; color: #7A8194; font-weight: bold; margin-bottom: 3px;">Client & Livraison</div>
                    <strong style="font-size: 11px;">{{ $customerName }}</strong><br>
                    @if(!empty($neighborhood))
                        <span style="color: #7A8194;">Quartier : {{ $neighborhood }}</span><br>
                    @endif
                    @if(!empty($courierName))
                        <span style="color: #12A150; font-weight: bold;">Livreur : {{ $courierName }}</span>
                    @endif
                </td>
            </tr>
        </table>
    </div>

    <table class="items-table">
        <thead>
            <tr>
                <th>Qté</th>
                <th>Article</th>
                <th class="text-right">Prix Unit.</th>
                <th class="text-right">Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach($items as $item)
                <tr>
                    <td><strong>{{ $item['quantity'] }}x</strong></td>
                    <td>
                        <strong>{{ $item['name'] }}</strong>
                        @if(!empty($item['options']))
                            <br><span style="font-size: 9px; color: #7A8194;">{{ $item['options'] }}</span>
                        @endif
                    </td>
                    <td class="text-right">{{ number_format($item['price'], 2, ',', ' ') }} DH</td>
                    <td class="text-right"><strong>{{ number_format($item['price'] * $item['quantity'], 2, ',', ' ') }} DH</strong></td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals-table">
        <tr>
            <td>Sous-total plats :</td>
            <td class="text-right"><strong>{{ number_format($subtotal, 2, ',', ' ') }} DH</strong></td>
        </tr>
        @if($deliveryFee > 0)
            <tr>
                <td>Frais de livraison :</td>
                <td class="text-right">{{ number_format($deliveryFee, 2, ',', ' ') }} DH</td>
            </tr>
        @endif
        <tr class="grand-total">
            <td>Total :</td>
            <td class="text-right">{{ number_format($total, 2, ',', ' ') }} DH</td>
        </tr>
    </table>

    <div class="footer">
        Merci pour votre confiance sur Foodi &bull; dev by faical
    </div>

</body>
</html>