import ENV from './../config.js';

const API_HOST = ENV.api_host;

/** All destinations, each with its sightseeing spots. */
export const fetchDestinations = async () => {
    const res = await fetch(`${API_HOST}/destination`);
    if (!res.ok) throw new Error('Could not load destinations');
    return res.json();
};

// Older class components call this with themselves to set destinationList.
export const getDestinations = (component) =>
    fetchDestinations()
        .then((list) => component.setState({ destinationList: list.map(({ location }) => location) }))
        .catch((error) => console.log(error));
