// Test helpers: the store's decoding of non-finite markers ("__Inf" / "__-Inf" / "__NaN"), as readSealed applies it.
import { decode } from '../../growth140-vgt-s8m/store.ts';

export const decodeNonFinite = <T>(value: T): T => decode<T>(JSON.stringify(value));
