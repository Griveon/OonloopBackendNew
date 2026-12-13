import { UserDashboardRepository } from "../repositories/userdashboard.repository.js";
import { CustomerOrderRepository } from "../../order/repository/customerorders.repository.js";

export class UserDashboardService {

    private repo: UserDashboardRepository;
    private customerOrderRepo: CustomerOrderRepository;

    constructor() {
        this.repo = new UserDashboardRepository();
        this.customerOrderRepo = new CustomerOrderRepository();
    }

    async getDashboard(userId: string) {

        const [
            profile,
            wishlist,
            cart,
            orderStats,
            recentOrders,
            shopStats,
        ] = await Promise.all([
            this.repo.getProfile(userId),
            this.repo.getWishlist(userId),
            this.repo.getCart(userId),
            this.repo.getOrderStats(userId),
            this.repo.getRecentOrders(userId),
            this.customerOrderRepo.getCustomerShopOrderStats(userId, {
                includeShopsList: false,
            }),
        ]);

        if (!profile) {
            throw new Error("Profile not found");
        }

        return {
            stats: {
                orders: orderStats.orderCount,
                wishlist: wishlist?.items?.length || 0,
                cart: cart?.items?.length || 0,
                totalSpend: orderStats.totalSpend,
                totalShops: shopStats.totalShops,
                totalShopOrders: shopStats.totalShopOrders,
                shopsSummaryText: shopStats.displayText,
            },
        };
    }
}