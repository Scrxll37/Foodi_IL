<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Relevé de Revenus Foodi</title>
  <style>
    body { font-family: DejaVu Sans, sans-serif; color: #0B1020; font-size: 11px; margin: 24px; }
    .header { border-top: 6px solid #FF5A00; padding-top: 14px; margin-bottom: 18px; }
    .brand { font-size: 18px; font-weight: bold; color: #FF5A00; }
    .summary { background: #0B1020; color: #FFFFFF; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #F1F5F9; text-align: left; padding: 8px; font-size: 10px; text-transform: uppercase; border-bottom: 2px solid #CBD5E1; }
    td { padding: 8px; border-bottom: 1px solid #E2E8F0; }
    .right { text-align: right; }
    .mint { color: #047857; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">FOODI COURIER — RELEVÉ DE REVENUS</div>
    <div>Coursier : <strong>{{ $courierName }}</strong> • Généré le {{ now()->format('d/m/Y à H:i') }}</div>
  </div>

  <div class="summary">
    Courses livrées : <strong>{{ count($orders) }}</strong> &nbsp;|&nbsp;
    Total crédité : <strong>+{{ number_format($totalEarned, 2) }} MAD</strong>
  </div>

  <table>
    <thead>
      <tr>
        <th>Course</th>
        <th>Date</th>
        <th>Restaurant</th>
        <th>Destination</th>
        <th class="right">Gain</th>
      </tr>
    </thead>
    <tbody>
      @foreach($orders as $o)
        @php
          $fee = (float) ($o->delivery_fee ?? $o->deliveryFee ?? 25);
        @endphp
        <tr>
          <td>#{{ $o->id }}</td>
          <td>{{ \Carbon\Carbon::parse($o->created_at ?? now())->format('d/m/Y H:i') }}</td>
          <td>{{ $o->restaurant_name ?? $o->restaurantName ?? 'Restaurant Foodi' }}</td>
          <td>{{ $o->delivery_neighborhood ?? $o->neighborhood ?? $o->address ?? 'Agadir' }}</td>
          <td class="right mint">+{{ number_format($fee, 2) }} MAD</td>
        </tr>
      @endforeach
    </tbody>
  </table>
</body>
</html>