import React from 'react';
import './searchSection.style.css';
import Form from 'react-bootstrap/Form';
import { GeoAlt } from 'react-bootstrap-icons';

export const SearchSection = ({rating, destinationList, destination, handleChange, randomClicked, q, sort, onSearch, onSort, reset}) => (
    <div className="search-section">
			<div className="container">
				<div className="row search-bar-row">
					<div className="col-md-1"></div>
					<div className="col-md-7">
						<Form.Control type="search" className="search-input" placeholder="Search captions and places, e.g. ferry, seawall, CN Tower"
							aria-label="Search posts" value={q} onChange={(e) => onSearch(e.target.value)} />
					</div>
					<div className="col-md-3">
						<Form.Select aria-label="Sort posts" className="sort-select" value={sort} onChange={(e) => onSort(e.target.value)}>
							<option value="recent">Newest first</option>
							<option value="top">Most liked</option>
							<option value="rating">Highest rated</option>
						</Form.Select>
					</div>
					<div className="col-md-1"></div>
				</div>
				<div className="row">
                    <div className="col-md-1"></div>
					<div className="col-md-3">
						<div className="filter">
                            <span className="timelineTitle">Filter by Destination<GeoAlt /></span>
                            <Form>
                                { destinationList.map(dest => (
                                    <Form.Check key={dest.replace(' ','')+'location'} className="destination" type="checkbox" label={dest} value={dest} checked={destination.includes(dest)} onClick={handleChange} readOnly />
                                )) }
                            </Form>
						</div>
					</div>
					<div className="col-md-3">
						<div className="filter">
                        <span className="timelineTitle">Or Rating</span>
                            <Form>
                                <Form.Check className="rating" type="checkbox" label="★✰✰✰✰" name="rating" value={1} checked={rating.includes(1)} onClick={handleChange} readOnly />
                                <Form.Check className="rating" type="checkbox" label="★★✰✰✰" value={2} name="rating" checked={rating.includes(2)} onClick={handleChange} readOnly />
                                <Form.Check className="rating" type="checkbox" label="★★★✰✰" value={3} name="rating" checked={rating.includes(3)} onClick={handleChange} readOnly />
                                <Form.Check className="rating" type="checkbox" label="★★★★✰" value={4} name="rating" checked={rating.includes(4)} onClick={handleChange} readOnly />
                                <Form.Check className="rating" type="checkbox" label="★★★★★" value={5} name="rating" checked={rating.includes(5)} onClick={handleChange} readOnly />
                            </Form>
						</div>
					</div>
                    <div className="col-md-3">
                        <div className="btn-filter filter">
                            <span className="timelineTitle">Or Try A</span>
                            <button id="random" className="btn random-btn" onClick={randomClicked}>Random Destination</button>
                            {(destination.length > 0 || rating.length > 0 || q) && (
                                <button className="btn btn-link clear-filters" onClick={reset}>Clear filters</button>
                            )}
                        </div>
                    </div>
                    <div className="col-md-2"></div>
				</div>
			</div>
		</div>
)