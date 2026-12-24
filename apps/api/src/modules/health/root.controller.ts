import { Controller, Get } from '@nestjs/common';

/** Opening the API's base address shows what is available instead of a 404. */
@Controller()
export class RootController {
  @Get()
  index() {
    return {
      name: 'Mini Morning Brief API',
      status: 'ok',
      endpoints: ['/health', '/instruments', '/watchlist', '/brief', '/brief/dates'],
    };
  }
}
