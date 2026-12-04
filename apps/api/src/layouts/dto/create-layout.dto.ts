import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

class LayoutColumnDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsBoolean()
  visible!: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  width?: number | null;
}

class LayoutSortDto {
  @IsString()
  @MinLength(1)
  columnId!: string;

  @IsIn(["asc", "desc"])
  direction!: "asc" | "desc";
}

class LayoutListDefinitionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutColumnDto)
  columns!: LayoutColumnDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutSortDto)
  sort!: LayoutSortDto[];

  @IsArray()
  @IsString({ each: true })
  groupBy!: string[];
}

class LayoutFormFieldDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsBoolean()
  visible!: boolean;

  @IsIn([1, 2, 3])
  colSpan!: 1 | 2 | 3;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsBoolean()
  rowBreak?: boolean;
}

class LayoutFormSectionDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsOptional()
  @IsString()
  title?: string | null;

  @IsOptional()
  @IsBoolean()
  custom?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutFormFieldDto)
  fields!: LayoutFormFieldDto[];
}

class LayoutFormDefinitionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutFormSectionDto)
  sections!: LayoutFormSectionDto[];
}

class LayoutDefinitionDto {
  @ValidateNested()
  @Type(() => LayoutListDefinitionDto)
  list!: LayoutListDefinitionDto;

  @ValidateNested()
  @Type(() => LayoutFormDefinitionDto)
  form!: LayoutFormDefinitionDto;
}

export class CreateLayoutDto {
  @IsString()
  @MinLength(1)
  sourceSystemKey!: string;

  @IsString()
  @MinLength(1)
  key!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LayoutDefinitionDto)
  definition?: LayoutDefinitionDto;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assignedUserKeys?: string[];
}
