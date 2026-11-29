import { CategoryDto } from './category.dto.ts';
export class ProductDto {
  title!: string;
  @ValidateNested()
  @Type(() => CategoryDto)
  category!: CategoryDto;
}
