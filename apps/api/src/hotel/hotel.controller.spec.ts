import { Test, TestingModule } from '@nestjs/testing';
import { HotelController } from './hotel.controller.js';
import { HotelService } from './hotel.service.js';
import { AuthService } from '../auth/auth.service.js';

describe('HotelController', () => {
  let controller: HotelController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HotelController],
      providers: [
        { provide: HotelService, useValue: {} },
        { provide: AuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get<HotelController>(HotelController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
