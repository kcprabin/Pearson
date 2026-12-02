import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';
import {
  CreateMenuItemDto,
  UpdateMenuItemDto,
  UpdatePoliciesDto,
} from './knowledge.dto.js';
import {
  KnowledgeService,
  type UploadedKnowledgeFile,
} from './knowledge.service.js';

@UseGuards(JwtAuthGuard)
@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Get()
  async getKnowledge(@Req() req: AuthenticatedRequest) {
    return this.knowledgeService.getKnowledgeBase(req.user!);
  }

  @Post('menu-items')
  async createMenuItem(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateMenuItemDto,
  ) {
    return this.knowledgeService.createMenuItem(req.user!, body);
  }

  @Patch('menu-items/:id')
  async updateMenuItem(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMenuItemDto,
  ) {
    return this.knowledgeService.updateMenuItem(req.user!, id, body);
  }

  @Delete('menu-items/:id')
  async deleteMenuItem(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.knowledgeService.deleteMenuItem(req.user!, id);
  }

  @Put('policies')
  async updatePolicies(
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdatePoliciesDto,
  ) {
    return this.knowledgeService.updatePolicies(req.user!, body.policies);
  }

  @Post('documents/upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: UploadedKnowledgeFile,
  ) {
    return this.knowledgeService.uploadDocument(req.user!, file);
  }

  @Delete('documents/:id')
  async deleteDocument(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.knowledgeService.deleteDocument(req.user!, id);
  }

  @Post('sync')
  async syncKnowledge(@Req() req: AuthenticatedRequest) {
    return this.knowledgeService.syncForTenant(req.user!);
  }
}
