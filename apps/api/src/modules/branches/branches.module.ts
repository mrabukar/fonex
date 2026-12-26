import { Module } from '@nestjs/common';
import { CatalogueModule } from '../catalogue/catalogue.module';
import { AdminBranchesController } from './branches.controller';
import { BranchesService } from './branches.service';

@Module({
  imports: [CatalogueModule],
  controllers: [AdminBranchesController],
  providers: [BranchesService],
})
export class BranchesModule {}
