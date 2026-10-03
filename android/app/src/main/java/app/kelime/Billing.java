package app.kelime;

import android.content.Context;
import android.widget.Toast;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import java.util.Collections;
import java.util.List;

/**
 * "Reklamları kaldır": a one-time Google Play purchase (product id "remove_ads", created in Play
 * Console → Monetize → In-app products). It removes the full-screen ads only; rewarded ads stay
 * (the player chooses to watch those). The purchase belongs to the Google Play account, so it comes
 * back by itself on a new phone or after reinstalling (restore() at every start and return to the app).
 */
final class Billing implements PurchasesUpdatedListener {

    static final String PRODUCT_ID = "remove_ads";
    private static final String PREFS = "ads";
    private static final String KEY_AD_FREE = "ad_free";

    private final MainActivity activity;
    private final BillingClient client;
    private boolean connected;
    private boolean connecting;
    private ProductDetails product;
    private volatile String price = "";
    private boolean buyWhenReady;

    Billing(MainActivity activity) {
        this.activity = activity;
        client = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
    }

    /** Ad-free on this phone (saved, so it works offline and before Google Play answers). */
    static boolean adFree(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_AD_FREE, false);
    }

    /** The price as Google Play shows it to this player (e.g. "₺120,00"), or "" before it's known. */
    String price() {
        return price;
    }

    void start() {
        connect(null);
    }

    private void connect(Runnable then) {
        if (connected) {
            if (then != null) then.run();
            return;
        }
        if (connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                activity.runOnUiThread(() -> {
                    connecting = false;
                    connected = result.getResponseCode() == BillingClient.BillingResponseCode.OK;
                    if (!connected) {
                        if (buyWhenReady) failed();
                        return;
                    }
                    loadProduct();
                    restore();
                    if (then != null) then.run();
                });
            }

            @Override
            public void onBillingServiceDisconnected() {
                activity.runOnUiThread(() -> {
                    connected = false;
                    connecting = false;
                });
            }
        });
    }

    private void loadProduct() {
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(PRODUCT_ID)
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build()))
                .build();
        client.queryProductDetailsAsync(params, (result, details) -> activity.runOnUiThread(() -> {
            List<ProductDetails> list = details == null ? null : details.getProductDetailsList();
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null && !list.isEmpty()) {
                product = list.get(0);
                ProductDetails.OneTimePurchaseOfferDetails offer = product.getOneTimePurchaseOfferDetails();
                price = offer != null ? offer.getFormattedPrice() : "";
            }
            if (buyWhenReady) {
                buyWhenReady = false;
                if (product != null) launch();
                else failed();
            }
        }));
    }

    /** Check what this Google Play account owns (also catches a purchase finished while away). */
    void restore() {
        if (!connected) {
            connect(null); // restore() runs again once connected
            return;
        }
        client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (result, purchases) -> activity.runOnUiThread(() -> {
                    if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) return; // keep what we knew
                    boolean owned = false;
                    for (Purchase p : purchases) {
                        if (isRemoveAds(p) && p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                            owned = true;
                            acknowledge(p);
                        }
                    }
                    setAdFree(owned); // a refunded purchase brings the ads back
                }));
    }

    /** "Reklamları kaldır" tapped on the page. */
    void buy() {
        if (adFree(activity)) {
            activity.runJs("window.__kelimeAdFree && window.__kelimeAdFree(true)");
            return;
        }
        if (connected && product != null) {
            launch();
            return;
        }
        buyWhenReady = true;
        if (connected) loadProduct();
        else connect(null);
    }

    private void launch() {
        BillingFlowParams params = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                        BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).build()))
                .build();
        BillingResult result = client.launchBillingFlow(activity, params);
        if (result.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restore();
        else if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) failed();
    }

    private void failed() {
        buyWhenReady = false;
        Toast.makeText(activity, R.string.billing_unavailable, Toast.LENGTH_LONG).show();
    }

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        activity.runOnUiThread(() -> {
            int code = result.getResponseCode();
            if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                restore();
                return;
            }
            if (code != BillingClient.BillingResponseCode.OK || purchases == null) return; // cancelled or failed
            for (Purchase p : purchases) {
                if (!isRemoveAds(p)) continue;
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    acknowledge(p);
                    setAdFree(true);
                } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    Toast.makeText(activity, R.string.billing_pending, Toast.LENGTH_LONG).show();
                }
            }
        });
    }

    /** Google refunds a purchase that isn't acknowledged within 3 days. */
    private void acknowledge(Purchase p) {
        if (p.isAcknowledged()) return;
        client.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
                ack -> { /* tried again at the next restore() if it failed */ });
    }

    private static boolean isRemoveAds(Purchase p) {
        return p.getProducts().contains(PRODUCT_ID);
    }

    private void setAdFree(boolean value) {
        boolean was = adFree(activity);
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_AD_FREE, value).apply();
        if (was != value) {
            activity.adFreeChanged();
            activity.runJs("window.__kelimeAdFree && window.__kelimeAdFree(" + value + ")");
        }
    }

    void destroy() {
        client.endConnection();
    }
}
