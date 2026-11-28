import { IsString, MinLength } from "class-validator";

export class OrderStepDto {
  @IsString()
  @MinLength(1)
  step!: string;
}
