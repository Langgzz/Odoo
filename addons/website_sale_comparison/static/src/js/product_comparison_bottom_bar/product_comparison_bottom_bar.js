import { Component, onWillStart, onWillDestroy, useState } from '@odoo/owl';
import { rpc } from '@web/core/network/rpc';
import { useBus } from '@web/core/utils/hooks';
import { formatCurrency } from '@web/core/currency';
import comparisonUtils from '@website_sale_comparison/js/website_sale_comparison_utils';
import { ProductRow } from '../product_row/product_row';

export class ProductComparisonBottomBar extends Component {
    static template = 'website_sale_comparison.ProductComparisonBottomBar';
    static components = { ProductRow };
    static props = {
        bus: Object,
    };

    setup() {
        super.setup();
        this.formatCurrency = formatCurrency;
        this.state = useState({
            products: new Map(),
            isFullwidth: this._detectFullwidthLayout()
        });
        useBus(this.props.bus, 'comparison_products_changed', (_) => this._loadProducts());
        onWillStart(this._loadProducts);
    }

    /**
     * Detect if the current page uses a full-width layout.
     */
    _detectFullwidthLayout() {
        return document.querySelector('.oe_website_sale')?.classList.contains('container-fluid');
    }

    /**
     * Load the products to compare from the server.
     * This method also removes any products that are no longer available from the comparison.
     */
    async _loadProducts() {
        const productIds = comparisonUtils.getComparisonProductIds();
        if (!productIds.length) {
            this.state.products.clear();
            return;
        }
        const productData = await rpc('/shop/compare/get_product_data', {
            product_ids: productIds,
        });

        this.state.products.clear();
        productData.forEach((product) => this.state.products.set(product.id, product));
        if (productIds.length > productData.length) {
            comparisonUtils.setComparisonProductIds(this.state.products.keys());
        }
    }

    /**
     * Get the URL of the comparison page with the selected products.
     *
     * @return {string} The URL of the comparison page.
     */
    get comparisonUrl() {
        const productIds = Array.from(this.state.products.keys());
        return `/shop/compare?products=${encodeURIComponent(productIds.join(','))}`;
    }

    /**
     * Get the count of products being compared.
     * @return {number} The number of products.
     */
    get productCount() {
        return this.state.products.size;
    }

    /**
     * Check if we're currently on the comparison page.
     * @return {boolean} True if on comparison page.
     */
    get isOnComparisonPage() {
        return window.location.pathname.includes('/shop/compare');
    }

    /**
     * Clear all products from the comparison.
     */
    clearAll() {
        this._clearComparisonList();
    }

    /**
     * "Done comparing" action - clears all products and goes to shop.
     */
    doneComparing() {
        this._clearComparisonList();
        window.location.href = '/shop';
    }

    /**
     * Go back to previous page.
     */
    goBack() {
        // Store current URL to detect if back navigation worked
        const currentUrl = window.location.href;
        
        // Try to go back
        window.history.back();
        
        // Fallback: if we're still on the same page after a short delay, redirect to shop
        setTimeout(() => {
            if (window.location.href === currentUrl) {
                window.location.href = '/shop';
            }
        }, 100);
    }


    /**
     * Shared logic to clear the comparison list.
     */
    _clearComparisonList() {
        comparisonUtils.setComparisonProductIds([]);
        this.props.bus.dispatchEvent(new CustomEvent('comparison_products_changed', { bubbles: true }));
    }
}
