import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from "../auth/jwt-auth.guard";
import { CreateLayoutDto } from "./dto/create-layout.dto";
import { UpdateLayoutDto } from "./dto/update-layout.dto";
import { LayoutsService } from "./layouts.service";

@Controller("layouts")
@UseGuards(JwtAuthGuard)
export class LayoutsController {
  constructor(private readonly layouts: LayoutsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.layouts.listForSite(this.requireSiteUid(req));
  }

  @Get("apps")
  listApps() {
    return this.layouts.listApps();
  }

  @Get("resolved")
  resolve(
    @Req() req: AuthenticatedRequest,
    @Query("app") app: string | undefined,
  ) {
    const appKey = (app ?? "").trim();
    return this.layouts.resolveForUser(
      this.requireSiteUid(req),
      this.requireUserUid(req),
      appKey,
    );
  }

  @Get("system/:key")
  getSystem(@Req() req: AuthenticatedRequest, @Param("key") key: string) {
    return this.layouts.getSystem(this.requireSiteUid(req), key);
  }

  @Get(":key")
  getOne(@Req() req: AuthenticatedRequest, @Param("key") key: string) {
    return this.layouts.getCustomer(this.requireSiteUid(req), key);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateLayoutDto) {
    return this.layouts.createForSite(
      this.requireSiteUid(req),
      this.requireUserUid(req),
      body,
    );
  }

  @Patch(":key")
  update(
    @Req() req: AuthenticatedRequest,
    @Param("key") key: string,
    @Body() body: UpdateLayoutDto,
  ) {
    return this.layouts.updateForSite(this.requireSiteUid(req), key, body);
  }

  @Delete(":key")
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param("key") key: string,
  ): Promise<{ ok: true }> {
    await this.layouts.deleteForSite(this.requireSiteUid(req), key);
    return { ok: true };
  }

  private requireSiteUid(req: AuthenticatedRequest): string {
    const siteUid = req.user?.siteUid;
    if (!siteUid) {
      throw new UnauthorizedException();
    }
    return siteUid;
  }

  private requireUserUid(req: AuthenticatedRequest): string {
    const userUid = req.user?.sub;
    if (!userUid) {
      throw new UnauthorizedException();
    }
    return userUid;
  }
}
