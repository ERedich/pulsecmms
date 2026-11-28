import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from "../auth/jwt-auth.guard";
import { CreateSupplierDto } from "./dto/create-supplier.dto";
import { UpdateSupplierDto } from "./dto/update-supplier.dto";
import { SuppliersService } from "./suppliers.service";

@Controller("suppliers")
@UseGuards(JwtAuthGuard)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.suppliers.listForSite(this.requireSiteUid(req));
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateSupplierDto) {
    return this.suppliers.createForSite(this.requireSiteUid(req), body);
  }

  @Get(":key")
  getOne(@Req() req: AuthenticatedRequest, @Param("key") key: string) {
    return this.suppliers.getForSite(this.requireSiteUid(req), key);
  }

  @Patch(":key")
  update(
    @Req() req: AuthenticatedRequest,
    @Param("key") key: string,
    @Body() body: UpdateSupplierDto,
  ) {
    return this.suppliers.updateForSite(
      this.requireSiteUid(req),
      key,
      body,
    );
  }

  @Delete(":key")
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param("key") key: string,
  ): Promise<{ ok: true }> {
    await this.suppliers.deleteForSite(this.requireSiteUid(req), key);
    return { ok: true };
  }

  private requireSiteUid(req: AuthenticatedRequest): string {
    const siteUid = req.user?.siteUid;
    if (!siteUid) {
      throw new UnauthorizedException();
    }
    return siteUid;
  }
}
