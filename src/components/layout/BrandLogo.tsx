import logo from '../../app/images/logo.jpeg'

export function BrandLogo() {
  return (
    <img
      src={logo}
      alt="TCC Chapeação"
      className="h-9 w-auto shrink-0 rounded-lg bg-black object-contain lg:h-10"
    />
  )
}
