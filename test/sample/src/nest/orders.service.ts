import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { Dep } from './dep.ts';

@Injectable()
export class OrdersService {
  constructor(
    private readonly a: Dep,
    private readonly b: Dep,
    private readonly c: Dep,
    private readonly d: Dep,
    private readonly e: Dep,
    private readonly f: Dep,
    private readonly g: Dep,
    private readonly h: Dep,
    private readonly i: Dep,
    @Inject(forwardRef(() => Dep)) private readonly j: Dep,
  ) {}
}

@Injectable()
export class SmallService {
  constructor(private readonly a: Dep, private readonly b: Dep) {}
}
