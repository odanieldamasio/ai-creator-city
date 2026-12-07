import { Module } from '@nestjs/common';

/**
 * Root module of the modular monolith (plan: Project Structure). Domain modules
 * (`auth`, `companies`, `city`, `audit`, `storage`, `health`) are added by later tasks.
 */
@Module({})
export class AppModule {}
