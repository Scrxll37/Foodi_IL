<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CuisineType;
use App\Models\MenuItem;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RestaurantController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Restaurant::query()
            ->whereNull('parent_restaurant_id')
            ->where('approval_status', 'approved')
            ->where('status', 'active')
            ->with(['branches', 'cuisineTypes', 'schedules']);

        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%")
                  ->orWhere('neighborhood', 'like', "%{$search}%");
            });
        }

        if ($cuisineSlug = $request->query('cuisine')) {
            $query->whereHas('cuisineTypes', function ($q) use ($cuisineSlug) {
                $q->where('slug', $cuisineSlug);
            });
        }

        if ($neighborhood = $request->query('neighborhood')) {
            $query->where(function ($q) use ($neighborhood) {
                $q->where('neighborhood', $neighborhood)
                  ->orWhereHas('branches', fn($b) => $b->where('neighborhood', $neighborhood));
            });
        }

        $restaurants = $query->get()->map(function (Restaurant $r) {
            return $this->formatRestaurantListItem($r);
        })->values();

        return response()->json($restaurants);
    }

    public function budgetMeals(Request $request): JsonResponse
    {
        $featuredMeals = MenuItem::where('price', '<=', 50)
            ->where('is_available', true)
            ->where('is_featured', 1)
            ->with(['restaurant' => function ($q) {
                $q->select('id', 'name', 'slug', 'logo_path', 'base_delivery_fee', 'rating_cache');
            }])
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        if ($featuredMeals->count() > 0) {
            $meals = $featuredMeals;
        } else {
            $meals = MenuItem::where('price', '<=', 50)
                ->where('price', '>=', 15)
                ->where('is_available', true)
                ->whereDoesntHave('category', function ($cq) {
                    $cq->where('name', 'like', '%Sauce%')
                       ->orWhere('name', 'like', '%Boisson%')
                       ->orWhere('name', 'like', '%Drinks%');
                })
                ->with(['restaurant' => function ($q) {
                    $q->select('id', 'name', 'slug', 'logo_path', 'base_delivery_fee', 'rating_cache');
                }])
                ->orderBy('sort_order', 'asc')
                ->orderBy('price', 'asc')
                ->take(30)
                ->get();
        }

        $formattedMeals = $meals->map(function ($meal) {
            $r = $meal->restaurant;
            return [
                'id' => (string) $meal->id,
                'name' => $meal->name,
                'description' => $meal->description ?? '',
                'price' => (float) $meal->price,
                'original_price' => $meal->original_price ? (float) $meal->original_price : null,
                'image_path' => $meal->image_path ?: '/images/cuisines/poulet.png',
                'is_popular' => (bool) $meal->is_popular,
                'is_featured' => (bool) $meal->is_featured,
                'restaurant' => [
                    'id' => $r ? (string) $r->id : null,
                    'name' => $r ? $r->name : 'Restaurant',
                    'slug' => $r ? $r->slug : '',
                    'logo_path' => $r ? ($r->logo_path ?? '/images/restaurants/McDonalds.png') : '/images/logo.png',
                    'base_delivery_fee' => $r ? (float) ($r->base_delivery_fee ?? 10.0) : 10.0,
                    'rating_cache' => $r ? (float) ($r->rating_cache ?? 4.8) : 4.8,
                ],
            ];
        })->values();

        return response()->json([
            'status' => 'success',
            'meals' => $formattedMeals,
            'total' => $formattedMeals->count(),
        ]);
    }

    public function show(string $idOrSlug): JsonResponse
    {
        $preview = request()->query('preview') === '1' || request()->header('X-Admin-Preview') === '1';

        $query = Restaurant::where(function ($q) use ($idOrSlug) {
            $q->where('id', $idOrSlug)->orWhere('slug', $idOrSlug);
        });

        if (!$preview) {
            $query->where('approval_status', 'approved')->where('status', 'active');
        }

        $restaurant = $query->with([
                'branches',
                'cuisineTypes',
                'schedules',
                'categories.menuItems.options.values',
            ])
            ->first();

        if (!$restaurant) {
            return response()->json([
                'status' => 'error',
                'message' => 'Restaurant non trouvé ou en attente d\'approbation',
            ], 404);
        }

        $formatted = $this->formatRestaurantDetail($restaurant);

        return response()->json([
            'status' => 'success',
            'data' => $formatted,
            'restaurant' => $formatted,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $slug = $request->input('slug');
        $restaurantId = $request->input('restaurantId');

        $restaurant = Restaurant::where(function ($q) use ($id, $slug, $restaurantId) {
            if ($id && is_numeric($id)) {
                $q->where('id', $id);
            }
            if ($slug) {
                $q->orWhere('slug', $slug);
            }
            if ($id && !is_numeric($id)) {
                $q->orWhere('slug', $id);
            }
            if ($restaurantId) {
                if (is_numeric($restaurantId)) {
                    $q->orWhere('id', $restaurantId);
                } else {
                    $q->orWhere('slug', $restaurantId);
                }
            }
        })->first();

        if (!$restaurant && $request->filled('name')) {
            $restaurant = Restaurant::where('name', $request->input('name'))->first();
        }

        if (!$restaurant) {
            return response()->json(['success' => false, 'message' => 'Restaurant non trouvé'], 404);
        }

        if ($request->filled('name')) {
            $restaurant->name = trim($request->input('name'));
        }
        if ($request->filled('phone')) {
            $restaurant->phone_number = trim($request->input('phone'));
        } elseif ($request->filled('phone_number')) {
            $restaurant->phone_number = trim($request->input('phone_number'));
        }
        if ($request->filled('address')) {
            $restaurant->address = trim($request->input('address'));
        }
        if ($request->filled('neighborhood')) {
            $restaurant->neighborhood = trim($request->input('neighborhood'));
        }
        if ($request->has('description')) {
            $restaurant->description = $request->input('description');
        }
        if ($request->filled('email')) {
            $restaurant->email = trim($request->input('email'));
        }
        if ($request->filled('city')) {
            $restaurant->city = trim($request->input('city'));
        }
        if ($request->has('avgPrepMinutes')) {
            $restaurant->estimated_prep_time_minutes = (int) $request->input('avgPrepMinutes');
        } elseif ($request->has('prepTime')) {
            $restaurant->estimated_prep_time_minutes = (int) $request->input('prepTime');
        }
        if ($request->has('minOrder')) {
            $restaurant->minimum_order_amount = (float) $request->input('minOrder');
        } elseif ($request->has('minimum_order_amount')) {
            $restaurant->minimum_order_amount = (float) $request->input('minimum_order_amount');
        }
        if ($request->has('deliveryFee')) {
            $restaurant->base_delivery_fee = (float) $request->input('deliveryFee');
        } elseif ($request->has('base_delivery_fee')) {
            $restaurant->base_delivery_fee = (float) $request->input('base_delivery_fee');
        }
        if ($request->has('isOpen')) {
            $restaurant->is_accepting_orders = (bool) $request->input('isOpen');
        } elseif ($request->has('is_accepting_orders')) {
            $restaurant->is_accepting_orders = (bool) $request->input('is_accepting_orders');
        }
        if ($request->has('autoAcceptOrders')) {
            $restaurant->auto_accept_orders = (bool) $request->input('autoAcceptOrders');
        } elseif ($request->has('auto_accept_orders')) {
            $restaurant->auto_accept_orders = (bool) $request->input('auto_accept_orders');
        }

        $logoInput = $request->input('logo') ?: $request->input('logo_path');
        if (!empty($logoInput)) {
            if (preg_match('/^data:image\/(png|jpeg|jpg);base64,(.+)$/is', $logoInput, $matches)) {
                $ext = (strtolower($matches[1]) === 'png') ? 'png' : 'jpg';
                $bin = base64_decode($matches[2], true);
                if ($bin !== false) {
                    $destDir = base_path('../frontend/public/images/restaurants');
                    if (!is_dir($destDir)) mkdir($destDir, 0755, true);
                    $filename = ($restaurant->slug ?: 'logo') . '-' . time() . '.' . $ext;
                    file_put_contents($destDir . DIRECTORY_SEPARATOR . $filename, $bin);
                    $backendDir = public_path('images/restaurants');
                    if (!is_dir($backendDir)) mkdir($backendDir, 0755, true);
                    file_put_contents($backendDir . DIRECTORY_SEPARATOR . $filename, $bin);
                    $restaurant->logo_path = '/images/restaurants/' . $filename;
                }
            } elseif (str_starts_with($logoInput, '/images/') || str_starts_with($logoInput, 'http')) {
                $restaurant->logo_path = $logoInput;
            }
        }

        $coverInput = $request->input('cover') ?: $request->input('cover_image_path');
        if (!empty($coverInput)) {
            if (preg_match('/^data:image\/(png|jpeg|jpg);base64,(.+)$/is', $coverInput, $matches)) {
                $ext = (strtolower($matches[1]) === 'png') ? 'png' : 'jpg';
                $bin = base64_decode($matches[2], true);
                if ($bin !== false) {
                    $destDir = base_path('../frontend/public/images/banners');
                    if (!is_dir($destDir)) mkdir($destDir, 0755, true);
                    $filename = ($restaurant->slug ?: 'banner') . '-' . time() . '.' . $ext;
                    file_put_contents($destDir . DIRECTORY_SEPARATOR . $filename, $bin);
                    $backendDir = public_path('images/banners');
                    if (!is_dir($backendDir)) mkdir($backendDir, 0755, true);
                    file_put_contents($backendDir . DIRECTORY_SEPARATOR . $filename, $bin);
                    $restaurant->cover_image_path = '/images/banners/' . $filename;
                }
            } elseif (str_starts_with($coverInput, '/images/') || str_starts_with($coverInput, 'http')) {
                $restaurant->cover_image_path = $coverInput;
            }
        }

        if ($request->filled('cuisine')) {
            $cuisineName = trim($request->input('cuisine'));
            $cType = \App\Models\CuisineType::where('name', $cuisineName)
                ->orWhere('slug', \Illuminate\Support\Str::slug($cuisineName))
                ->first();
            if ($cType) {
                $restaurant->cuisineTypes()->sync([$cType->id]);
            }
        }

        if ($request->filled('openingTime') || $request->filled('closingTime')) {
            $opensAt = $request->input('openingTime') ?: '11:00';
            $closesAt = $request->input('closingTime') ?: '23:30';
            if (strlen($opensAt) === 5) $opensAt .= ':00';
            if (strlen($closesAt) === 5) $closesAt .= ':00';
            for ($d = 0; $d <= 6; $d++) {
                \App\Models\RestaurantSchedule::updateOrCreate(
                    ['restaurant_id' => $restaurant->id, 'day_of_week' => $d],
                    ['opens_at' => $opensAt, 'closes_at' => $closesAt, 'is_closed' => false]
                );
            }
        }

        if ($request->has('branches') && is_array($request->input('branches'))) {
            $submittedBranches = $request->input('branches');
            foreach ($submittedBranches as $b) {
                $bName = $b['name'] ?? null;
                if (!$bName) continue;
                $bSlug = \Illuminate\Support\Str::slug($restaurant->name . ' ' . $bName);
                $branchRecord = Restaurant::where('parent_restaurant_id', $restaurant->id)
                    ->where(function ($q) use ($b, $bSlug) {
                        if (!empty($b['id']) && is_numeric($b['id'])) $q->where('id', $b['id']);
                        $q->orWhere('slug', $bSlug);
                    })->first();

                if (!$branchRecord) {
                    $branchRecord = new Restaurant();
                    $branchRecord->parent_restaurant_id = $restaurant->id;
                    $branchRecord->slug = $bSlug;
                    $branchRecord->approval_status = 'approved';
                    $branchRecord->status = 'active';
                    $branchRecord->city = 'Agadir';
                }

                $branchRecord->name = $bName;
                $branchRecord->address = $b['address'] ?? $restaurant->address;
                $branchRecord->neighborhood = $b['neighborhood'] ?? $restaurant->neighborhood;
                $branchRecord->phone_number = $b['phone'] ?? $restaurant->phone_number;
                $branchRecord->latitude = $b['lat'] ?? $restaurant->latitude;
                $branchRecord->longitude = $b['lng'] ?? $restaurant->longitude;
                $branchRecord->is_accepting_orders = $b['isOpen'] ?? true;
                if (!empty($b['logo'])) $branchRecord->logo_path = $b['logo'];
                $branchRecord->save();
            }
        }

        if ($request->has('categories') && is_array($request->input('categories'))) {
            foreach ($request->input('categories') as $catIdx => $catData) {
                $catName = $catData['name'] ?? null;
                if (!$catName) continue;
                $catId = $catData['id'] ?? null;
                $category = null;
                if ($catId && is_numeric($catId)) {
                    $category = \App\Models\MenuCategory::where('restaurant_id', $restaurant->id)->where('id', $catId)->first();
                }
                if (!$category) {
                    $category = \App\Models\MenuCategory::where('restaurant_id', $restaurant->id)->where('name', $catName)->first();
                }
                if (!$category) {
                    $category = \App\Models\MenuCategory::create([
                        'restaurant_id' => $restaurant->id,
                        'name' => $catName,
                        'description' => $catData['description'] ?? '',
                        'sort_order' => $catIdx,
                        'is_active' => true,
                    ]);
                } else {
                    $category->name = $catName;
                    $category->sort_order = $catIdx;
                    $category->save();
                }

                if (!empty($catData['dishes']) && is_array($catData['dishes'])) {
                    foreach ($catData['dishes'] as $dishIdx => $dish) {
                        $dishName = $dish['name'] ?? null;
                        if (!$dishName) continue;
                        $dishId = $dish['id'] ?? null;
                        $menuItem = null;
                        if ($dishId && is_numeric($dishId)) {
                            $menuItem = \App\Models\MenuItem::where('restaurant_id', $restaurant->id)->where('id', $dishId)->first();
                        }
                        if (!$menuItem) {
                            $menuItem = \App\Models\MenuItem::where('restaurant_id', $restaurant->id)->where('name', $dishName)->first();
                        }
                        $dishImage = $dish['image'] ?? null;
                        if ($dishImage && preg_match('/^data:image\/(png|jpeg|jpg);base64,(.+)$/is', $dishImage, $mMatches)) {
                            $mExt = (strtolower($mMatches[1]) === 'png') ? 'png' : 'jpg';
                            $mBin = base64_decode($mMatches[2], true);
                            if ($mBin !== false) {
                                $mDest = base_path('../frontend/public/images/meals');
                                if (!is_dir($mDest)) mkdir($mDest, 0755, true);
                                $mFileName = 'dish-' . $restaurant->id . '-' . time() . '-' . $dishIdx . '.' . $mExt;
                                file_put_contents($mDest . DIRECTORY_SEPARATOR . $mFileName, $mBin);
                                $dishImage = '/images/meals/' . $mFileName;
                            }
                        }

                        $dishData = [
                            'restaurant_id' => $restaurant->id,
                            'menu_category_id' => $category->id,
                            'name' => $dishName,
                            'description' => $dish['description'] ?? '',
                            'price' => (float) ($dish['price'] ?? 0),
                            'original_price' => !empty($dish['promoPrice']) ? (float) $dish['promoPrice'] : null,
                            'image_path' => $dishImage ?: '/images/meals/chickentenders.png',
                            'is_available' => isset($dish['isAvailable']) ? (bool) $dish['isAvailable'] : true,
                            'is_popular' => !empty($dish['isPopular']),
                            'sort_order' => $dishIdx,
                        ];

                        if (!$menuItem) {
                            \App\Models\MenuItem::create($dishData);
                        } else {
                            $menuItem->update($dishData);
                        }
                    }
                }
            }
        }

        $restaurant->save();

        $restaurant->load(['branches', 'cuisineTypes', 'schedules', 'categories.menuItems.options.values']);
        $detail = $this->formatRestaurantDetail($restaurant);

        return response()->json([
            'success' => true,
            'message' => 'Restaurant mis à jour avec succès dans MySQL',
            'restaurant' => $detail,
            'data' => $detail,
        ]);
    }

    public function cuisines(): JsonResponse
    {
        $cuisines = CuisineType::all()->map(function (CuisineType $c) {
            return [
                'id' => (string) $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'description' => $c->description,
                'image' => $c->image_path,
                'icon' => $c->icon_path,
            ];
        });

        return response()->json($cuisines);
    }

    private function formatRestaurantListItem(Restaurant $r): array
    {
        $primaryCuisine = $r->cuisineTypes->first();

        return [
            'id' => (string) $r->id,
            'name' => $r->name,
            'slug' => $r->slug ?? strtolower(str_replace(' ', '-', $r->name)),
            'logo' => $r->logo_path ?? '/images/restaurants/McDonalds.png',
            'cover' => $r->cover_image_path ?? '/images/banners/mcdo1.png',
            'rating' => (float) ($r->rating_cache ?? 4.8),
            'reviewCount' => (int) ($r->total_ratings ?? 120),
            'cuisine' => $primaryCuisine?->name ?? 'Fast Food',
            'cuisineSlug' => $primaryCuisine?->slug ?? 'fast-food',
            'deliveryTime' => ($r->estimated_prep_time_minutes ?? 20) . ' - ' . (($r->estimated_prep_time_minutes ?? 20) + 10) . ' min',
            'deliveryFee' => (float) ($r->base_delivery_fee ?? 10.0),
            'minOrder' => (float) ($r->minimum_order_amount ?? 30.0),
            'neighborhood' => $r->neighborhood ?? 'Agadir Centre',
            'address' => $r->address ?? 'Agadir',
            'phone' => $r->phone_number,
            'lat' => (float) $r->latitude,
            'lng' => (float) $r->longitude,
            'avgPrepMinutes' => (int) ($r->estimated_prep_time_minutes ?? 20),
            'autoAcceptOrders' => (bool) $r->auto_accept_orders,
            'isOpen' => (bool) $r->is_accepting_orders,
            'branches' => $r->branches->map(function (Restaurant $b) {
                return [
                    'id' => (string) $b->id,
                    'name' => $b->branch_name ?? $b->name,
                    'neighborhood' => $b->neighborhood ?? '',
                    'address' => $b->address ?? '',
                    'lat' => (float) $b->latitude,
                    'lng' => (float) $b->longitude,
                    'phone' => $b->phone_number,
                    'logo' => $b->logo_path,
                    'isOpen' => (bool) $b->is_accepting_orders,
                ];
            })->values()->all(),
        ];
    }

    private function formatRestaurantDetail(Restaurant $r): array
    {
        $base = $this->formatRestaurantListItem($r);

        $base['categories'] = $r->categories->map(function ($cat) {
            return [
                'id' => (string) $cat->id,
                'name' => $cat->name,
                'description' => $cat->description,
                'dishes' => $cat->menuItems->map(function ($dish) {
                    $optionsMap = [];
                    foreach ($dish->options as $opt) {
                        $key = strtolower($opt->name);
                        $optionsMap[$key] = $opt->values->pluck('name')->all();
                    }

                    return [
                        'id' => (string) $dish->id,
                        'name' => $dish->name,
                        'description' => $dish->description ?? '',
                        'price' => (float) $dish->price,
                        'promoPrice' => $dish->original_price ? (float) $dish->original_price : null,
                        'image' => $dish->image_path ?? '/images/cuisines/bigmac.png',
                        'isPopular' => (bool) $dish->is_popular,
                        'isAvailable' => (bool) $dish->is_available,
                        'hasOptions' => !empty($optionsMap),
                        'options' => !empty($optionsMap) ? $optionsMap : null,
                    ];
                })->values()->all(),
            ];
        })->values()->all();

        return $base;
    }
}
