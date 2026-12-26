import {
  branchActiveSchema,
  branchProductsSchema,
  branchSchema,
} from '@fonex/shared';
import { createZodDto } from 'nestjs-zod';

export class BranchDto extends createZodDto(branchSchema) {}
export class BranchActiveDto extends createZodDto(branchActiveSchema) {}
export class BranchProductsDto extends createZodDto(branchProductsSchema) {}
