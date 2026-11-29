import styled from 'styled-components';
const Heading = styled.h1<{ accent: string }>`
  color: ${(p: { accent: string }) => p.accent};
`;
export function Title({ accent }: { accent: string }) {
  return <Heading accent={accent}>Hello</Heading>;
}
