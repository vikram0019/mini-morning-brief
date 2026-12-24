import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import { SYMBOL_PATTERN, normaliseSymbol } from './symbol';

export class AddToWatchlistDto {
  @Transform(({ value }) => (typeof value === 'string' ? normaliseSymbol(value) : value))
  @IsString({ message: 'symbol must be a string' })
  @Matches(SYMBOL_PATTERN, { message: 'symbol must be 1-32 letters, digits, "&" or "-"' })
  symbol!: string;
}
