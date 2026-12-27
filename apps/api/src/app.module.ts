import { Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { auth } from './auth/auth';
import { PrismaModule } from './prisma/prisma.module';
import { ContactModule } from './modules/contact/contact.module';
import { AdminModule } from './modules/admin/admin.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ProductsModule } from './modules/products/products.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { PartnersModule } from './modules/partners/partners.module';
import { NewsModule } from './modules/news/news.module';
import { BranchesModule } from './modules/branches/branches.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { OrdersModule } from './modules/orders/orders.module';
import { HomepageModule } from './modules/homepage/homepage.module';
import { HomepageSlidesModule } from './modules/homepage-slides/homepage-slides.module';

@Module({
  imports: [
    AuthModule.forRoot({ auth }),
    PrismaModule,
    ContactModule,
    AdminModule,
    CategoriesModule,
    ProductsModule,
    CatalogueModule,
    PartnersModule,
    NewsModule,
    BranchesModule,
    DeliveryModule,
    OrdersModule,
    HomepageModule,
    HomepageSlidesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
