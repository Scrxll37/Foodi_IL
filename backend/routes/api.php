<?php

use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerAddressController;
use App\Http\Controllers\Api\DriverDispatchController;
use App\Http\Controllers\Api\DriverPdfController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\OrderDispatchController;
use App\Http\Controllers\Api\PartnerApplicationController;
use App\Http\Controllers\Api\PlatformSettingController;
use App\Http\Controllers\Api\RestaurantController;
use App\Http\Controllers\Api\RestaurantReportController;
use App\Http\Controllers\Api\ReviewController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'index']);
Route::get('/settings/tarifs', [PlatformSettingController::class, 'index']);
Route::get('/cuisines', [RestaurantController::class, 'cuisines']);
Route::get('/meals/budget', [RestaurantController::class, 'budgetMeals']);
Route::get('/restaurants', [RestaurantController::class, 'index']);
Route::get('/restaurants/{idOrSlug}', [RestaurantController::class, 'show']);
Route::get('/orders/track/{token}', [OrderController::class, 'track']);
Route::get('/partners/check-application', [PartnerApplicationController::class, 'checkApplicationStatus']);

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:auth');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:auth');
Route::post('/auth/email/send-otp', [AuthController::class, 'sendEmailOtp'])->middleware('throttle:forgot-password');
Route::post('/auth/email/verify-otp', [AuthController::class, 'verifyEmailOtp'])->middleware('throttle:auth');
Route::post('/auth/send-otp', [AuthController::class, 'sendEmailOtp'])->middleware('throttle:forgot-password');
Route::post('/auth/verify-otp', [AuthController::class, 'verifyEmailOtp'])->middleware('throttle:auth');
Route::post('/auth/forgot-password', [AuthController::class, 'sendPasswordResetLink'])->middleware('throttle:forgot-password');
Route::post('/auth/reset-password', [AuthController::class, 'resetPasswordWithToken'])->middleware('throttle:sensitive-submit');

Route::middleware(['auth:sanctum', 'role:client,driver,restaurant,admin'])->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::post('/auth/change-password', [AuthController::class, 'changePassword'])->middleware('throttle:sensitive-submit');
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications', [NotificationController::class, 'store']);
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/secure/drivers/{driverUserId}/{fileType}', [PartnerApplicationController::class, 'showDriverPrivateFile'])
        ->whereNumber('driverUserId')
        ->whereIn('fileType', ['avatar', 'cin', 'cin_back', 'license', 'registration', 'insurance', 'vehicle']);
});

Route::middleware(['auth:sanctum', 'role:client'])->group(function () {
    Route::get('/customer/addresses', [CustomerAddressController::class, 'index']);
    Route::post('/customer/addresses', [CustomerAddressController::class, 'store']);
    Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:sensitive-submit');
    Route::post('/orders/discard', [OrderController::class, 'discard']);
    Route::post('/orders/pending-request', [OrderController::class, 'createPendingRequest'])->middleware('throttle:sensitive-submit');
    Route::get('/orders/pending-request/{requestId}', [OrderController::class, 'checkPendingRequest']);
    Route::post('/orders/pending-request/{requestId}/cancel', [OrderController::class, 'cancelPendingRequest']);
    Route::get('/orders/{orderId}/receipt-pdf', [OrderController::class, 'downloadReceiptPdf']);
    Route::post('/reviews', [ReviewController::class, 'store']);
    Route::post('/partners/driver-apply', [PartnerApplicationController::class, 'applyDriver'])->middleware('throttle:sensitive-submit');
    Route::post('/partners/restaurant-apply', [PartnerApplicationController::class, 'applyRestaurant'])->middleware('throttle:sensitive-submit');
});

Route::middleware(['auth:sanctum', 'role:client,driver,admin'])->group(function () {
    Route::post('/driver/reports/application-pdf', [PartnerApplicationController::class, 'exportDriverApplicationPdf']);
});

Route::middleware(['auth:sanctum', 'role:client,restaurant,admin'])->group(function () {
    Route::post('/restaurant/reports/application-pdf', [RestaurantReportController::class, 'exportApplicationPdf']);
});

Route::middleware(['auth:sanctum', 'role:driver'])->group(function () {
    Route::post('/driver/location', [DriverDispatchController::class, 'updateLocation']);
    Route::get('/driver/offers', [DriverDispatchController::class, 'pollOffers']);
    Route::post('/driver/offers/{id}/accept', [DriverDispatchController::class, 'acceptOffer']);
    Route::post('/driver/offers/{id}/decline', [DriverDispatchController::class, 'declineOffer']);
    Route::post('/driver/orders/{id}/arrive', [DriverDispatchController::class, 'markArrived']);
    Route::post('/driver/orders/{id}/pickup', [DriverDispatchController::class, 'confirmPickupWithCode']);
    Route::post('/driver/orders/{id}/deliver', [DriverDispatchController::class, 'markDelivered']);
    Route::get('/driver/orders/{orderId}/receipt-pdf', [DriverPdfController::class, 'downloadReceipt']);
    Route::get('/driver/statement-pdf', [DriverPdfController::class, 'downloadStatement']);
});

Route::middleware(['auth:sanctum', 'role:driver,restaurant,admin'])->group(function () {
    Route::post('/orders/update', [OrderController::class, 'updateStatus']);
    Route::post('/restaurant/reports/receipt-pdf', [RestaurantReportController::class, 'exportReceiptPdf']);
});

Route::middleware(['auth:sanctum', 'role:restaurant,admin'])->group(function () {
    Route::post('/restaurants/update', [RestaurantController::class, 'update']);
    Route::match(['post', 'put', 'patch'], '/restaurants/{id}', [RestaurantController::class, 'update']);
    Route::post('/restaurant/reports/statistics-pdf', [RestaurantReportController::class, 'exportStatisticsPdf']);
    Route::post('/orders/{id}/search-driver', [OrderDispatchController::class, 'searchDriver']);
    Route::post('/orders/pending-request/{requestId}/respond', [OrderController::class, 'respondPendingRequest']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/admin/pending-applications', [PartnerApplicationController::class, 'pendingApplications']);
    Route::post('/admin/approve-application', [PartnerApplicationController::class, 'updateApplicationStatus']);
    Route::get('/admin/users', [AdminUserController::class, 'index']);
    Route::put('/admin/users/{id}/password', [AdminUserController::class, 'updatePassword']);
    Route::patch('/admin/users/{id}/ban', [AdminUserController::class, 'toggleBan']);
    Route::get('/admin/drivers', [AdminUserController::class, 'drivers']);
});
