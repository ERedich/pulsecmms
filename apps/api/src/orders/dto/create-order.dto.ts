import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from "class-validator";

export class CreateOrderDto {
  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  type!: string;

  @IsBoolean()
  external!: boolean;

  @IsString()
  @MinLength(1)
  assetKey!: string;

  @IsOptional()
  @IsString()
  costCenterKey?: string | null;

  @IsOptional()
  @IsString()
  employeeKey?: string | null;

  @IsOptional()
  @IsString()
  departmentKey?: string | null;

  @IsOptional()
  @IsString()
  supplierKey?: string | null;

  @IsOptional()
  @IsString()
  plannedStart?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(Number.MIN_VALUE)
  plannedDurationHours?: number | null;
}
