import { Controller, Get, Inject } from '@nestjs/common';
import type { City } from '@ai-creator-city/contracts';
import { CurrentAccount } from '../auth/decorators.js';
import type { AuthContext } from '../auth/session.service.js';
import { CityService } from './city.service.js';

@Controller('city')
export class CityController {
  constructor(@Inject(CityService) private readonly city: CityService) {}

  @Get()
  get(@CurrentAccount() auth: AuthContext): Promise<City> {
    return this.city.getCity(auth.accountId);
  }
}
