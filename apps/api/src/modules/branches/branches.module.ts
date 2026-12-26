import { Module } from '@nestjs/common';
import { CatalogueModule } from '../catalogue/catalogue.module';
import { AdminBranchesController } from './branches.controller';
import { BranchesService } from './branches.service';
import { ShopBranchesController } from './shop-branches.controller';

@Module({
  imports: [CatalogueModule],
  controllers: [AdminBranchesController, ShopBranchesController],
  providers: [BranchesService],
})
export class BranchesModule {}
