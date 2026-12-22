import { expect } from '@rstest/core';
import * as jestDomMatchers from '@testing-library/jest-dom/matchers';

expect.extend(jestDomMatchers);
import { pools } from './src/data/seed';
import { setDirectory } from './src/data/pools';
setDirectory(pools);
