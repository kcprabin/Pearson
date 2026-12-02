import {
  IsDate,
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class FirstLOginDto {
  @IsString({ message: 'Restaurant name must be text.' })
  @IsNotEmpty({ message: 'Restaurant name is required.' })
  restaurantName: string;

  @IsString({ message: 'Username must be text.' })
  @IsNotEmpty({ message: 'Username is required.' })
  ownerName: string;

  @IsNotEmpty({ message: 'Phone number is required.' })
  phoneNumber: number;

  @IsOptional()
  @IsString({ message: 'Owner phone number must be text.' })
  ownerPhoneNumber?: string;

  @IsOptional()
  @IsString({ message: 'Address must be text.' })
  address?: string;

  @IsOptional()
  @IsString({ message: 'Email must be text.' })
  email?: string;

  @IsOptional()
  @IsString({ message: 'Owner email must be text.' })
  ownerEmail?: string;
}

export class CheckUserDto {
  @IsString({ message: 'Phone number must be text.' })
  @IsNotEmpty({ message: 'Phone number is required.' })
  phoneNumber: string;
}
export class LoginDto{
  @IsString({ message: 'username must be text.' })
  @IsNotEmpty({ message: 'Username is required.' })
  username:string 

  @IsString({ message: 'Thread ID must be text.' })
  @IsNotEmpty({ message: 'Thread ID is required.' })
  password:string

}
export class UpdateRestroDto {
  @IsString({ message: 'Thread ID must be text.' })
  @IsNotEmpty({ message: 'Thread ID is required.' })
  thread_id: string;

  @IsOptional()
  @IsString({ message: 'Restaurant name must be text.' })
  RestaurantName?: string;

  @IsOptional()
  @IsString({ message: 'Address must be text.' })
  address?: string;

  @IsOptional()
  @IsNumber({}, { message: 'Phone number must be a number.' })
  @Min(1000000000, { message: 'Phone number must have at least 10 digits.' })
  @Max(999999999999999, { message: 'Phone number must not exceed 15 digits.' })
  phoneNumber?: number;

  @IsOptional()
  @IsEmail({}, { message: 'Email must be a valid email address.' })
  email?: string;

  @IsOptional()
  @IsString({ message: 'Owner name must be text.' })
  ownerName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Owner email must be a valid email address.' })
  ownerEmail?: string;

  @IsOptional()
  @IsNumber({}, { message: 'Owner phone number must be a number.' })
  @Min(1000000000, {
    message: 'Owner phone number must have at least 10 digits.',
  })
  @Max(999999999999999, {
    message: 'Owner phone number must not exceed 15 digits.',
  })
  ownerPhoneNumber?: number;
}

export class orderByUserDto {
  @IsString({ message: 'Username must be text.' })
  @IsNotEmpty({ message: 'Username is required.' })
  username: string;

  @IsOptional()
  @IsNumber({}, { message: 'Restaurant ID must be a number.' })
  restaurantId?: number;

  @IsOptional()
  @IsString({ message: 'Restaurant name must be text.' })
  restaurantName?: string;

  @IsArray({ message: 'Items must be an array.' })
  @IsNotEmpty({ message: 'Items are required.' })
  @IsString({ each: true, message: 'Each item must be text.' })
  items: string[];

  @IsNumber({}, { message: 'Total price must be a number.' })
  @IsNotEmpty({ message: 'Total price is required.' })
  @Min(0, { message: 'Total price must be a positive number.' })
  price: number;

  @IsOptional()
  @IsString({ message: 'Order status must be text.' })
  orderStatus?: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';

  @IsOptional()
  @IsString()
  orderType?: 'dine-in' | 'takeaway' | 'delivery';

  @IsOptional()
  @IsString()
  specialRequests?: string;

  @IsOptional()
  @IsString()
  senderJid?: string;

  @IsOptional()
  @IsString()
  orderCode?: string;

  @IsOptional()
  @IsString()
  botId?: string;
}

export class updateOrderStatusDto {
  @IsString({ message: 'Order ID must be text.' })
  @IsNotEmpty({ message: 'Order ID is required.' })
  orderId: string;

  @IsString({ message: 'Status must be text.' })
  @IsNotEmpty({ message: 'Status is required.' })
  status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
}

export class feedbackDto {
  @IsString({ message: 'Username must be text.' })
  @IsNotEmpty({ message: 'Username is required.' })
  username: string;

  @IsString({ message: 'Restaurant name must be text.' })
  @IsNotEmpty({ message: 'Restaurant name is required.' })
  restaurantName: string;

  @IsString({ message: 'Feedback text must be text.' })
  @IsNotEmpty({ message: 'Feedback text is required.' })
  feedbackText: string;

  @IsOptional()
  @IsNumber({}, { message: 'Rating must be a number.' })
  @Min(1)
  @Max(5)
  rating?: number;
}


