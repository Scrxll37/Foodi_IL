<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PlatformSettingController;
use App\Http\Controllers\Api\RestaurantController;
use App\Http\Controllers\Api\CustomerAddressController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PartnerApplicationController;
use App\Http\Controllers\Api\DriverPdfController;
use App\Http\Controllers\Api\OrderDispatchController;
use App\Http\Controllers\Api\RestaurantReportController;
use App\Http\Controllers\Api\DriverDispatchController;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Order;
use App\Models\DriverProfile;

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'app' => 'Foodi Backend API',
        'timestamp' => now()->toISOString(),
        'database' => [
            'connected' => true,
            'tables' => [
                'restaurants' => Restaurant::count(),
                'orders' => Order::count(),
                'drivers' => DriverProfile::count(),
            ],
            'settings' => PlatformSetting::current(),
        ],
    ]);
});

Route::get('/settings/tarifs', [PlatformSettingController::class, 'index']);

Route::get('/cuisines', [RestaurantController::class, 'cuisines']);
Route::get('/meals/budget', [RestaurantController::class, 'budgetMeals']);
Route::get('/restaurants', [RestaurantController::class, 'index']);
Route::get('/restaurants/{idOrSlug}', [RestaurantController::class, 'show']);
Route::post('/restaurants/update', [RestaurantController::class, 'update']);
Route::post('/restaurant/reports/statistics-pdf', [RestaurantReportController::class, 'exportStatisticsPdf']);
Route::post('/restaurant/reports/receipt-pdf', [RestaurantReportController::class, 'exportReceiptPdf']);
Route::post('/restaurant/reports/application-pdf', [RestaurantReportController::class, 'exportApplicationPdf']);
Route::match(['post', 'put', 'patch'], '/restaurants/{id}', [RestaurantController::class, 'update']);


Route::get('/customer/addresses', [CustomerAddressController::class, 'index']);
Route::post('/customer/addresses', [CustomerAddressController::class, 'store']);

Route::get('/orders', [OrderController::class, 'index']);
Route::post('/orders', [OrderController::class, 'store']);
Route::post('/orders/update', [OrderController::class, 'updateStatus']);
Route::post('/orders/discard', [OrderController::class, 'discard']);
Route::get('/orders/track/{token}', [OrderController::class, 'track']);
Route::post('/orders/{id}/search-driver', [OrderDispatchController::class, 'searchDriver']);

Route::post('/orders/pending-request', [OrderController::class, 'createPendingRequest']);
Route::get('/orders/pending-request/{requestId}', [OrderController::class, 'checkPendingRequest']);
Route::post('/orders/pending-request/{requestId}/respond', [OrderController::class, 'respondPendingRequest']);
Route::post('/orders/pending-request/{requestId}/cancel', [OrderController::class, 'cancelPendingRequest']);

Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/register', [AuthController::class, 'register']);
Route::get('/auth/me', [AuthController::class, 'me']);
Route::post('/auth/profile', [AuthController::class, 'updateProfile']);
Route::post('/auth/email/send-otp', [AuthController::class, 'sendEmailOtp']);
Route::post('/auth/email/verify-otp', [AuthController::class, 'verifyEmailOtp']);
Route::post('/auth/send-otp', [AuthController::class, 'sendEmailOtp']);
Route::post('/auth/verify-otp', [AuthController::class, 'verifyEmailOtp']);
Route::post('/auth/change-password', [AuthController::class, 'changePassword']);
Route::post('/auth/forgot-password', [AuthController::class, 'sendPasswordResetLink']);
Route::post('/auth/reset-password', [AuthController::class, 'resetPasswordWithToken']);

Route::get('/notifications', [NotificationController::class, 'index']);
Route::post('/notifications/read', [NotificationController::class, 'markRead']);
Route::post('/notifications', [NotificationController::class, 'store']);

Route::post('/partners/driver-apply', [PartnerApplicationController::class, 'applyDriver']);
Route::post('/partners/restaurant-apply', [PartnerApplicationController::class, 'applyRestaurant']);
Route::get('/partners/check-application', [PartnerApplicationController::class, 'checkApplicationStatus']);
Route::get('/admin/pending-applications', [PartnerApplicationController::class, 'pendingApplications']);
Route::post('/admin/approve-application', [PartnerApplicationController::class, 'updateApplicationStatus']);


Route::post('/driver/location', [DriverDispatchController::class, 'updateLocation']);
Route::get('/driver/offers', [DriverDispatchController::class, 'pollOffers']);
Route::post('/driver/offers/{id}/accept', [DriverDispatchController::class, 'acceptOffer']);
Route::post('/driver/offers/{id}/decline', [DriverDispatchController::class, 'declineOffer']);
Route::post('/driver/orders/{id}/arrive', [DriverDispatchController::class, 'markArrived']);
Route::post('/driver/orders/{id}/pickup', [DriverDispatchController::class, 'confirmPickupWithCode']);
Route::post('/driver/orders/{id}/deliver', [DriverDispatchController::class, 'markDelivered']);
Route::get('/driver/orders/{orderId}/receipt-pdf', [DriverPdfController::class, 'downloadReceipt']);
Route::get('/driver/statement-pdf', [DriverPdfController::class, 'downloadStatement']);