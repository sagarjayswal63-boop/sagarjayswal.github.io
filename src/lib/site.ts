export const basePath = '/sagarjayswal.github.io';
export const asset = (path: string) => `${basePath}/${path.replace(/^\//, '')}`;
export const site = {
  name: 'Sagar Jayswal', firstName: 'Sagar',
  title: 'Automation & Controls Technician',
  email: 'sagarjayswal63@gmail.com', phone: '437-962-0400', phoneHref: 'tel:+14379620400',
  location: 'Scarborough, ON',
  linkedin: 'https://www.linkedin.com/in/sagar-jayswal',
  url: 'https://sagarjayswal63-boop.github.io/sagarjayswal.github.io/',
  description: 'Sagar Jayswal is an Automation & Controls Technician in Toronto who troubleshoots, programs and commissions PLC, HMI, robot and machine-vision systems.',
};
export const resumePath = asset('assets/Sagar-Jayswal-Automation-Resume.pdf');
