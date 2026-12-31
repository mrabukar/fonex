import { Module } from '@nestjs/common';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { auth } from './auth/auth';
import { PrismaModule } from './prisma/prisma.module';
import { ContactModule } from './modules/contact/contact.module';
import { EnquiriesModule } from './modules/enquiries/enquiries.module';
import { AdminModule } from './modules/admin/admin.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ProductsModule } from './modules/products/products.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { PartnersModule } from './modules/partners/partners.module';
import { NewsModule } from './modules/news/news.module';
import { BranchesModule } from './modules/branches/branches.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { HomepageModule } from './modules/homepage/homepage.module';
import { HomepageSlidesModule } from './modules/homepage-slides/homepage-slides.module';

/** What a visitor sent too many of, by the name of the method. */
const LIMITED: Record<string, string> = { place: 'orders', submit: 'messages' };

@Module({
  imports: [
    // Per visitor address, for the routes that use ThrottlerGuard. Refused tries count too.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: minutes(10), limit: 5 }],
      errorMessage: (context) =>
        `Too many ${LIMITED[context.getHandler().name] ?? 'tries'} from your connection. Wait 10 minutes, or call us.`,
    }),
    // Stripe's notifications are checked against the body exactly as it arrived.
    AuthModule.forRoot({ auth, bodyParser: { rawBody: true } }),
    PrismaModule,
    ContactModule,
    EnquiriesModule,
    AdminModule,
    CategoriesModule,
    ProductsModule,
    CatalogueModule,
    PartnersModule,
    NewsModule,
    BranchesModule,
    DeliveryModule,
    OrdersModule,
    PaymentsModule,
    HomepageModule,
    HomepageSlidesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
