import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

interface TsConfigShape {
  compilerOptions?: { paths?: Record<string, string[]> };
}

// Path aliases (@common/*, @modules/*, ...) live in tsconfig.json, so they are read
// from there instead of being duplicated here.
const { config } = ts.readConfigFile('./tsconfig.json', (path) => ts.sys.readFile(path)) as {
  config?: TsConfigShape;
};
const paths = config?.compilerOptions?.paths ?? {};

const jestConfig: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: ['src/**/*.(t|j)s', '!src/main.ts', '!src/**/*.module.ts'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
};

export default jestConfig;
