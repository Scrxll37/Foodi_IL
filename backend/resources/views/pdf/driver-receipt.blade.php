<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Reçu Course #{{ $order->id }}</title>
  <style>
    body { font-family: DejaVu Sans, sans-serif; color: #0B1020; font-size: 12px; margin: 28px; }
    .top-bar { border-top: 6px solid #FF5A00; padding-top: 16px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: bold; color: #FF5A00; }
    .title { font-size: 16px; font-weight: bold; margin-top: 4px; }
    .meta { color: #64748B; font-size: 11px; margin-top: 2px; }
    .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; }
    .box-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #FF5A00; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    td { padding: 8px 4px; border-bottom: 1px solid #E2E8F0; }
    .right { text-align: right; }
    .total-row td { font-size: 15px; font-weight: bold; color: #047857; border-bottom: none; padding-top: 12px; }
    .footer { margin-top: 28px; font-size: 10px; color: #94A3B8; text-align: center; }
  </style>
</head>
<body>
  <div class="top-bar">
    <div class="brand">FOODI COURIER</div>
    <div class="title">Reçu Officiel de Livraison — Course #{{ $order->id }}</div>
    <div class="meta">Édité le {{ now()->format('d/m/Y à H:i') }} • Statut : {{ $statusLabel }}</div>
  </div>

  <div class="box">
    <div class="box-title">Informations Coursier</div>
    <div><strong>Coursier :</strong> {{ $courierName }}</div>
    <div><strong>Véhicule :</strong> Yamaha NMAX 155 (48291-A-33)</div>
  </div>

  <div class="box">
    <div class="box-title">Itinéraire de la course</div>
    <div><strong>Retrait :</strong> {{ $order->restaurant_name ?? $order->restaurantName ?? 'Restaurant Foodi' }} ({{ $order->shop_neighborhood ?? $order->shopNeighborhood ?? 'Agadir' }})</div>
    <div><strong>Client :</strong> {{ $order->customer_name ?? $order->customerName ?? 'Client Foodi' }} — {{ $order->delivery_address ?? $order->address ?? 'Agadir' }}</div>
    <div><strong>Date de course :</strong> {{ $dateStr }} à {{ $timeStr }}</div>
  </div>

  <table>
    <tr>
      <td>Forfait prise en charge</td>
      <td class="right">{{ number_format($baseFee, 2) }} MAD</td>
    </tr>
    <tr>
      <td>Indemnité kilométrique ({{ $distance }})</td>
      <td class="right">{{ number_format($distanceBonus, 2) }} MAD</td>
    </tr>
    <tr class="total-row">
      <td>TOTAL CRÉDITÉ</td>
      <td class="right">+{{ number_format($earned, 2) }} MAD</td>
    </tr>
  </table>

  <div class="footer">Document généré automatiquement par Foodi Courier.</div>
</body>
</html>