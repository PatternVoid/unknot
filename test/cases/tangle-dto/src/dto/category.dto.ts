import { ProductDto } from './product.dto.ts';
export class CategoryDto {
  name!: string;
  @ValidateNested({ each: true } as never)
  @Type(() => ProductDto)
  products!: ProductDto[];
}
